import { DurableObject } from "cloudflare:workers";
import {
  codePattern,
  heartbeatMs,
  input,
  reconnectGraceMs,
} from "../../../shared/teamgame/protocol";
import { envelope, mac, type Envelope } from "../../../shared/teamgame/service";
import {
  advance,
  control,
  GameError,
  join,
  newRoom,
  playInput,
  snapshot,
  updatePresence,
  type Actor,
  type Room,
} from "./state";

interface Env {
  ROOMS: DurableObjectNamespace<TeamRoom>;
  ALLOWED_ORIGINS: string;
  TEAMGAME_SECRET: string;
}
const lifetime = 24 * 3600 * 1000;
function fail(status: number, error: string) {
  return Response.json({ error }, { status });
}

const worker = {
  async fetch(request: Request, env: Env) {
    const code = new URL(request.url).pathname.slice(1);
    if (!codePattern.test(code)) return fail(404, "방 주소를 확인해 주세요.");
    if (request.headers.get("Upgrade") === "websocket") {
      const origin = request.headers.get("Origin");
      if (
        !origin ||
        !env.ALLOWED_ORIGINS.split(",")
          .map((o) => o.trim())
          .includes(origin)
      )
        return fail(403, "접속 주소를 확인해 주세요.");
    } else if (request.method !== "POST")
      return fail(405, "허용되지 않은 요청입니다.");
    return env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(request);
  },
};
export default worker;

interface Ticket extends Actor {
  expires: number;
}
const ticketLifetime = 30_000;
// The public projection screens share a bucket. Each player and the owner
// have independent budgets, even when everyone is on the same Wi-Fi.
const ticketLimits = {
  display: { pending: 18, issued: 24 },
  host: { pending: 6, issued: 12 },
  player: { pending: 3, issued: 8 },
};
export class TeamRoom extends DurableObject<Env> {
  private room?: Room;
  private tick?: ReturnType<typeof setTimeout>;
  private deadline?: ReturnType<typeof setTimeout>;
  private dirty = false;
  private lastBroadcast = 0;
  private expires = 0;
  private checkAt = Infinity;
  private tickets = new Map<string, Ticket>();
  private issued = new Map<string, number[]>();
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      const saved = await ctx.storage.get<{ room: Room; expires: number }>(
        "current",
      );
      if (saved) {
        this.room = saved.room;
        this.expires = saved.expires;
        this.tickets =
          (await ctx.storage.get<Map<string, Ticket>>("tickets")) ?? new Map();
        this.issued =
          (await ctx.storage.get<Map<string, number[]>>("issued")) ?? new Map();
        if (Date.now() < this.expires && !this.sync(Date.now(), true))
          this.schedule();
      }
    });
    ctx.setWebSocketAutoResponse(
      new WebSocketRequestResponsePair("ping", "pong"),
    );
  }

  private save() {
    void this.ctx.storage.put("current", {
      room: this.room,
      expires: this.expires,
    });
  }

  private send(socket: WebSocket, rejectedSeq?: number) {
    if (!this.room || socket.readyState !== 1) return;
    const actor = socket.deserializeAttachment() as Actor;
    try {
      const state = snapshot(this.room, actor, Date.now());
      socket.send(
        JSON.stringify(
          rejectedSeq === undefined ? state : { ...state, rejectedSeq },
        ),
      );
    } catch {
      socket.close(4000, "Disconnected");
    }
  }

  private broadcast() {
    this.lastBroadcast = Date.now();
    this.dirty = false;
    for (const socket of this.ctx.getWebSockets()) this.send(socket);
  }

  private refreshPresence(now: number) {
    const room = this.room;
    if (!room) return;
    const online = new Set<string>();
    this.checkAt = Infinity;
    for (const ws of this.ctx.getWebSockets()) {
      if (ws.readyState !== 1) continue;
      const actor = ws.deserializeAttachment() as Ticket & { connectedAt?: number };
      if (actor.role !== "player") continue;
      const lastPing = this.ctx.getWebSocketAutoResponseTimestamp(ws)?.getTime();
      const due = (lastPing ?? actor.connectedAt ?? actor.expires) + heartbeatMs * 3;
      if (now >= due) {
        ws.close(4000, "Heartbeat timeout");
        continue;
      }
      online.add(actor.id);
      this.checkAt = Math.min(this.checkAt, due);
    }
    updatePresence(room, online, now);
  }

  private schedule() {
    if (!this.room) return;
    const { round, phase } = this.room;
    let at = this.expires;
    if (round && phase === "countdown") at = round.startAt;
    if (round && phase === "playing") at = round.endAt;
    if (phase !== "closed") {
      at = Math.min(at, this.checkAt);
      for (const { offline } of this.room.players) {
        if (offline && !offline.expired)
          at = Math.min(at, offline.since + reconnectGraceMs);
      }
    }
    void this.ctx.storage.setAlarm(Math.min(at, this.expires));
    // Keep the active match responsive even if a puzzle gets no more inputs.
    // The persistent alarm still handles eviction or a runtime restart.
    if (this.deadline !== undefined) clearTimeout(this.deadline);
    if (at < this.expires) {
      this.deadline = setTimeout(
        () => {
          if (!this.sync()) this.schedule();
        },
        Math.max(0, at - Date.now()),
      );
    }
    this.scheduleTick();
  }

  private scheduleTick() {
    if (this.tick || this.room?.phase !== "playing") return;
    const id = this.room.round?.game;
    const timed = id === 2 || id === 17 || id === 18;
    if (!this.dirty && !timed) return;
    this.tick = setTimeout(
      () => {
        this.tick = undefined;
        const room = this.room;
        if (!room || room.phase !== "playing") return;
        const revision = room.revision;
        advance(room, Date.now());
        room.serial++;
        // Every serial visible to clients must also survive a restart.
        this.save();
        this.broadcast();
        if (room.revision !== revision) this.schedule();
        else this.scheduleTick();
      },
      Math.max(10, 250 - (Date.now() - this.lastBroadcast)),
    );
  }

  async alarm() {
    if (!this.room) return;
    if (Date.now() >= this.expires) {
      for (const ws of this.ctx.getWebSockets()) ws.close(4001, "Expired");
      this.room = undefined;
      this.tickets.clear();
      this.issued.clear();
      await this.ctx.storage.delete(["current", "tickets", "issued"]);
      return;
    }
    if (!this.sync(Date.now(), true)) this.schedule();
  }

  private openSocket(request: Request) {
    const [, ticket] = (
      request.headers.get("Sec-WebSocket-Protocol") ?? ""
    ).split(/,\s*/);
    if (!this.room || !ticket || this.expires <= Date.now())
      return fail(401, "방 입장권을 다시 받아 주세요.");
    const actor = this.tickets.get(ticket);
    if (!actor || actor.expires <= Date.now())
      return fail(401, "입장권이 만료되었습니다.");
    this.tickets.delete(ticket);
    void this.ctx.storage.put("tickets", this.tickets);
    if (actor.role === "player" && !this.room.players.some((p) => p.id === actor.id))
      return fail(401, "참가할 팀을 다시 선택해 주세요.");
    const [client, server] = Object.values(new WebSocketPair());
    if (actor.role === "player") {
      for (const old of this.ctx.getWebSockets(actor.id))
        old.close(4002, "Replaced");
    }
    this.ctx.acceptWebSocket(server, [actor.id || "display"]);
    server.serializeAttachment({ ...actor, connectedAt: Date.now() });
    if (!this.sync(Date.now(), actor.role === "player")) this.send(server);
    this.scheduleTick();
    return new Response(null, {
      status: 101,
      webSocket: client,
      headers: { "Sec-WebSocket-Protocol": "teamgame" },
    });
  }

  // Return true when the new state was already broadcast and timers rearmed.
  private sync(now = Date.now(), checkPresence = false): boolean {
    const room = this.room;
    if (!room) return false;
    const previous = room.revision;
    if (checkPresence || now >= this.checkAt) this.refreshPresence(now);
    advance(room, now);
    if (previous === room.revision) return false;
    room.serial++;
    this.save();
    this.broadcast();
    this.schedule();
    return true;
  }

  async fetch(request: Request) {
    if (request.headers.get("Upgrade") === "websocket")
      return this.openSocket(request);
    const body = await request.text();
    if (body.length > 4096) return fail(413, "요청이 너무 큽니다.");
    const signature = await mac(
      this.env.TEAMGAME_SECRET,
      new URL(request.url).pathname + body,
    );
    const received = request.headers.get("X-Signature") ?? "";
    const encoder = new TextEncoder();
    if (
      !/^[a-f0-9]{64}$/.test(received) ||
      !crypto.subtle.timingSafeEqual(
        encoder.encode(signature),
        encoder.encode(received),
      )
    ) {
      return fail(403, "유효하지 않은 서명입니다.");
    }
    try {
      const call = envelope.parse(JSON.parse(body));
      if (call.expires <= Date.now() || call.expires > Date.now() + 65000)
        return fail(403, "요청이 만료되었습니다.");
      return this.handle(call);
    } catch (e) {
      if (e instanceof GameError) return fail(e.status, e.message);
      return fail(400, "요청 형식을 확인해 주세요.");
    }
  }

  private handle({ actor, operation: op }: Envelope) {
    const now = Date.now();
    if (op.kind === "create") {
      if (actor.role !== "host") return fail(403, "권한이 없습니다.");
      if (!this.room) {
        const room = newRoom(actor.id, op.requestId, op.teams);
        if (op.game)
          control(
            room,
            actor,
            {
              type: "select",
              game: op.game,
              requestId: op.requestId,
              expectedRevision: 0,
            },
            now,
          );
        this.room = room;
        this.expires = now + lifetime;
        this.save();
        this.schedule();
      }
      if (this.room.owner !== actor.id || this.room.creation !== op.requestId)
        return fail(409, "이미 사용 중인 방입니다.");
      return Response.json({ ok: true });
    }
    const room = this.room;
    if (!room || this.expires <= now)
      return fail(404, "방이 없거나 만료되었습니다.");
    if (actor.role === "host" && actor.id !== room.owner)
      return fail(403, "방을 만든 계정으로 접속해 주세요.");
    this.sync(now);
    if (op.kind === "join") {
      if (actor.role !== "player") return fail(403, "참가자 전용입니다.");
      join(room, actor.id, op.team);
      this.refreshPresence(now);
    } else if (op.kind === "command") {
      control(room, actor, op, now);
    } else if (op.kind === "ticket") {
      if (
        actor.role === "player" &&
        !room.players.some((p) => p.id === actor.id)
      )
        return fail(401, "참가할 팀을 선택해 주세요.");
      const limits = ticketLimits[actor.role];
      const bucket = actor.role + ":" + actor.id;
      let pending = 0;
      for (const [key, pass] of this.tickets) {
        if (pass.expires <= now) this.tickets.delete(key);
        else if (pass.role === actor.role && pass.id === actor.id) pending++;
      }
      for (const [key, times] of this.issued) {
        if (times[times.length - 1] <= now - ticketLifetime) this.issued.delete(key);
      }
      const recent = (this.issued.get(bucket) ?? []).filter((t) => t > now - ticketLifetime);
      if (pending >= limits.pending || recent.length >= limits.issued)
        return fail(429, "잠시 후 다시 접속해 주세요.");
      const ticket = crypto.randomUUID();
      this.issued.set(bucket, [...recent, now]);
      this.tickets.set(ticket, { ...actor, expires: now + ticketLifetime });
      void this.ctx.storage.put({ tickets: this.tickets, issued: this.issued });
      return Response.json({ ticket });
    } else {
      if (
        actor.role === "player" &&
        !room.players.some((p) => p.id === actor.id)
      ) {
        return Response.json({
          phase: room.phase,
          teams: room.teams.map((name, index) => ({
            name,
            count: room.players.filter((p) => p.team === index).length,
            connected: room.players.filter((p) => p.team === index && !p.offline).length,
          })),
        });
      }
      return Response.json(snapshot(room, actor, now));
    }
    room.serial++;
    this.save();
    this.broadcast();
    this.schedule();
    return Response.json(snapshot(room, actor, now));
  }

  webSocketMessage(ws: WebSocket, data: string | ArrayBuffer) {
    if (!this.room || typeof data !== "string" || data.length > 512) return;
    const actor = ws.deserializeAttachment() as Actor;
    if (actor.role !== "player" || ws.readyState !== 1) return;
    let message;
    try {
      message = input.safeParse(JSON.parse(data));
    } catch {
      return;
    }
    if (!message.success) return;
    const now = Date.now();
    this.sync(now);
    const previous = this.room.revision;
    const accepted = playInput(this.room, actor, message.data, now);
    if (accepted) {
      this.room.serial++;
      this.save();
      this.dirty = true;
    }
    if (this.room.revision !== previous) {
      this.broadcast();
      this.schedule();
    } else {
      this.send(ws, accepted ? undefined : message.data.seq);
      this.scheduleTick();
    }
  }
  webSocketClose(ws: WebSocket) {
    ws.close(1000);
    this.sync(Date.now(), true);
  }
  webSocketError(ws: WebSocket) {
    ws.close(4000, "Disconnected");
    this.sync(Date.now(), true);
  }
}
