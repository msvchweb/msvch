import { DurableObject } from "cloudflare:workers";
import type {
  ChatMessage,
  GuestSession,
  PlayerState,
  ServerMessage,
} from "../../../shared/showcase/protocol";
import {
  ClientMessageSchema,
  ModerationSchema,
} from "../../../shared/showcase/schemas";
import {
  canMoveTo,
  isWalkable,
  spawnPosition,
  WORLD,
} from "../../../shared/showcase/map";
import { hash } from "../../../shared/showcase/crypto";
import { readBody, errorResponse } from "../../../shared/showcase/http";
import { ShowcaseError } from "../../../shared/showcase/errors";
import { authenticateRoom } from "./auth";
import { ShowcaseData } from "./data";
import type { Env } from "./env";
interface Connection {
  guest: GuestSession;
  player: PlayerState;
  joinedAt: number;
  lastMoveAt: number;
  moveCredit: number;
  window: number;
  messages: number;
  moves: number;
}
type ChatRow = {
  id: string;
  client_id: string;
  sender_id: string;
  nickname: string;
  body: string;
  created_at: number;
};
const DAY = 86400000;
const MAX_MOVE_CREDIT = WORLD.speed;

function canReach(from: PlayerState, to: { x: number; y: number }) {
  if (canMoveTo(from, to)) return true;
  // A client can go around a corner between the two samples we receive.
  const horizontalFirst = { x: to.x, y: from.y };
  const verticalFirst = { x: from.x, y: to.y };
  return (
    (canMoveTo(from, horizontalFirst) && canMoveTo(horizontalFirst, to)) ||
    (canMoveTo(from, verticalFirst) && canMoveTo(verticalFirst, to))
  );
}

function chat(row: ChatRow): ChatMessage {
  return {
    id: row.id,
    clientMessageId: row.client_id,
    senderId: row.sender_id,
    nickname: row.nickname,
    body: row.body,
    createdAt: row.created_at,
  };
}
export class ShowcaseRoom extends DurableObject<Env> {
  private connections = new Map<WebSocket, Connection>();
  private dirty = new Map<string, PlayerState>();
  private flushTimer?: ReturnType<typeof setTimeout>;
  private enabled = true;
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.storage.sql.exec(
      "CREATE TABLE IF NOT EXISTS chat (id TEXT PRIMARY KEY, client_id TEXT NOT NULL, sender_id TEXT NOT NULL, nickname TEXT NOT NULL, body TEXT NOT NULL, created_at INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS receipts (visitor TEXT NOT NULL, client_id TEXT NOT NULL, message_id TEXT NOT NULL, hash TEXT NOT NULL, created_at INTEGER NOT NULL, PRIMARY KEY(visitor,client_id)); CREATE TABLE IF NOT EXISTS mutes (visitor TEXT PRIMARY KEY, until_at INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS chat_limits (visitor TEXT PRIMARY KEY, window INTEGER NOT NULL, count INTEGER NOT NULL, last_at INTEGER NOT NULL);",
    );
    ctx.setWebSocketAutoResponse(
      new WebSocketRequestResponsePair("ping", "pong"),
    );
    for (const ws of ctx.getWebSockets()) {
      const saved = ws.deserializeAttachment() as Connection | null;
      if (saved) this.connections.set(ws, saved);
    }
    ctx.blockConcurrencyWhile(async () => {
      this.enabled = (
        await new ShowcaseData(env.DB).settings()
      ).realtimeEnabled;
    });
  }
  private persist(ws: WebSocket, state: Connection) {
    ws.serializeAttachment(state);
  }
  private send(ws: WebSocket, message: ServerMessage) {
    try {
      if (
        ((ws as WebSocket & { bufferedAmount?: number }).bufferedAmount ?? 0) >
        262144
      ) {
        ws.close(4004, "Slow connection");
        return;
      }
      ws.send(JSON.stringify(message));
    } catch {
      this.remove(ws);
    }
  }
  private broadcast(message: ServerMessage) {
    for (const ws of this.connections.keys()) this.send(ws, message);
  }
  private history(): ChatMessage[] {
    return this.ctx.storage.sql
      .exec<ChatRow>(
        "SELECT * FROM chat WHERE created_at>? ORDER BY created_at DESC, id DESC LIMIT 50",
        Date.now() - DAY,
      )
      .toArray()
      .reverse()
      .map(chat);
  }
  private muted(visitor: string): number {
    return (
      this.ctx.storage.sql
        .exec<{ until_at: number }>(
          "SELECT until_at FROM mutes WHERE visitor=? AND until_at>?",
          visitor,
          Date.now(),
        )
        .toArray()[0]?.until_at ?? 0
    );
  }
  private remove(ws: WebSocket) {
    const state = this.connections.get(ws);
    if (!state) return;
    this.connections.delete(ws);
    this.dirty.delete(state.player.connectionId);
    this.broadcast({
      type: "players.patch",
      players: [],
      removed: [state.player.connectionId],
    });
  }
  async fetch(request: Request): Promise<Response> {
    try {
      const url = new URL(request.url);
      if (url.pathname === "/state")
        return Response.json({
          enabled: this.enabled,
          players: [...this.connections.values()].map((c) => ({
            ...c.player,
            mutedUntil: this.muted(c.guest.visitorId),
          })),
          recentChat: this.history(),
        });
      if (url.pathname === "/control") return this.control(request);
      if (
        url.pathname !== "/room" ||
        request.headers.get("Upgrade")?.toLowerCase() !== "websocket"
      )
        return new Response("Not found", { status: 404 });
      const guest = await authenticateRoom(request, this.env);
      if (!this.enabled)
        throw new ShowcaseError(
          409,
          "ROOM_CLOSED",
          "지금은 작품 목록으로 관람해 주세요.",
        );
      const pair = new WebSocketPair();
      const client = pair[0],
        server = pair[1];
      const previous = [...this.connections.entries()].find(
        ([, c]) => c.guest.visitorId === guest.visitorId,
      );
      if (!previous && this.connections.size >= 30) {
        server.accept();
        this.send(server, {
          type: "error",
          code: "ROOM_FULL",
          message:
            "전시장 정원이 찼습니다. 작품을 둘러보며 잠시 기다려 주세요.",
        });
        server.close(4003, "Room full");
        return new Response(null, { status: 101, webSocket: client });
      }
      if (previous) {
        this.remove(previous[0]);
        previous[0].close(4001, "Opened in another tab");
      }
      const requested = {
        x: Number(url.searchParams.get("x")),
        y: Number(url.searchParams.get("y")),
      };
      const position = isWalkable(requested) ? requested : spawnPosition;
      const now = Date.now();
      const state: Connection = {
        guest,
        player: {
          id: crypto.randomUUID(),
          connectionId: crypto.randomUUID(),
          nickname: guest.nickname,
          color: guest.color,
          ...position,
          direction: "down",
          moving: false,
          seq: 0,
        },
        joinedAt: now,
        lastMoveAt: now,
        moveCredit: MAX_MOVE_CREDIT,
        window: Math.floor(now / 1000),
        messages: 0,
        moves: 0,
      };
      this.ctx.acceptWebSocket(server);
      this.connections.set(server, state);
      this.persist(server, state);
      this.send(server, {
        type: "room.snapshot",
        selfId: state.player.id,
        players: [...this.connections.values()].map((c) => c.player),
        recentChat: this.history(),
        serverTime: now,
        protocolVersion: 1,
      });
      this.broadcast({
        type: "players.patch",
        players: [state.player],
        removed: [],
      });
      await this.ctx.storage.setAlarm(now + 30000);
      return new Response(null, { status: 101, webSocket: client });
    } catch (error) {
      return errorResponse(error);
    }
  }
  async webSocketMessage(
    ws: WebSocket,
    raw: string | ArrayBuffer,
  ): Promise<void> {
    const state = this.connections.get(ws);
    if (!state) {
      ws.close(4001, "Replaced connection");
      return;
    }
    let clientMessageId: string | undefined;
    try {
      if (
        typeof raw !== "string" ||
        new TextEncoder().encode(raw).length > 4096
      )
        throw new ShowcaseError(
          400,
          "INVALID_MESSAGE",
          "메시지가 너무 큽니다.",
        );
      const now = Date.now(),
        window = Math.floor(now / 1000);
      if (state.window !== window) {
        state.window = window;
        state.messages = 0;
        state.moves = 0;
      }
      if (++state.messages > 30) {
        ws.close(4008, "Too many messages");
        this.remove(ws);
        return;
      }
      const parsed = ClientMessageSchema.safeParse(JSON.parse(raw));
      if (!parsed.success)
        throw new ShowcaseError(
          400,
          "INVALID_MESSAGE",
          "메시지 형식을 확인해 주세요.",
        );
      const message = parsed.data;
      if (message.type === "move") {
        if (++state.moves > 8)
          throw new ShowcaseError(
            429,
            "RATE_LIMIT",
            "이동 요청이 너무 많습니다.",
          );
        if (message.seq <= state.player.seq) return;
        const distance = Math.hypot(
          message.x - state.player.x,
          message.y - state.player.y,
        );
        // Refill over time so a short burst of delayed packets can still be accepted.
        const credit = Math.min(
          MAX_MOVE_CREDIT,
          (state.moveCredit ?? MAX_MOVE_CREDIT) +
            (WORLD.speed * Math.max(0, now - state.lastMoveAt)) / 1000,
        );
        if (
          distance > credit + 4 ||
          !canReach(state.player, message)
        ) {
          this.send(ws, {
            type: "players.patch",
            players: [state.player],
            removed: [],
          });
          return;
        }
        Object.assign(state.player, {
          x: message.x,
          y: message.y,
          direction: message.direction,
          moving: message.moving,
          seq: message.seq,
        });
        state.lastMoveAt = now;
        state.moveCredit = Math.max(0, credit - distance);
        this.dirty.set(state.player.connectionId, { ...state.player });
        if (!this.flushTimer)
          this.flushTimer = setTimeout(() => {
            this.flushTimer = undefined;
            this.broadcast({
              type: "players.patch",
              players: [...this.dirty.values()],
              removed: [],
            });
            this.dirty.clear();
          }, 250);
      } else {
        clientMessageId = message.clientMessageId;
        if (this.muted(state.guest.visitorId))
          throw new ShowcaseError(403, "MUTED", "잠시 채팅이 제한되었습니다.");
        const bodyHash = await hash(message.body);
        // Crypto awaits can allow another event in. Re-check socket membership before changing shared state.
        if (!this.connections.has(ws)) return;
        const saved = this.ctx.storage.sql
          .exec<{ hash: string; message_id: string }>(
            "SELECT hash,message_id FROM receipts WHERE visitor=? AND client_id=?",
            state.guest.visitorId,
            message.clientMessageId,
          )
          .toArray()[0];
        if (saved) {
          if (saved.hash !== bodyHash)
            throw new ShowcaseError(
              409,
              "CONFLICT",
              "다른 내용에 같은 메시지 번호를 사용할 수 없습니다.",
            );
          this.send(ws, {
            type: "chat.ack",
            id: saved.message_id,
            clientMessageId: message.clientMessageId,
          });
          return;
        }
        const limit = this.ctx.storage.sql
          .exec<{ window: number; count: number; last_at: number }>(
            "SELECT * FROM chat_limits WHERE visitor=?",
            state.guest.visitorId,
          )
          .toArray()[0];
        const minute = Math.floor(now / 60000);
        if (
          limit &&
          (now - limit.last_at < 1000 ||
            (limit.window === minute && limit.count >= 10))
        )
          throw new ShowcaseError(
            429,
            "RATE_LIMIT",
            "잠시 기다린 뒤 대화를 보내 주세요.",
            limit.window === minute && limit.count >= 10 ? 60 : 1,
          );
        const created: ChatMessage = {
          id: crypto.randomUUID(),
          clientMessageId: message.clientMessageId,
          senderId: state.player.id,
          nickname: state.player.nickname,
          body: message.body,
          createdAt: now,
        };
        this.ctx.storage.transactionSync(() => {
          this.ctx.storage.sql.exec(
            "INSERT INTO chat_limits(visitor,window,count,last_at) VALUES (?,?,1,?) ON CONFLICT(visitor) DO UPDATE SET count=CASE WHEN window=excluded.window THEN count+1 ELSE 1 END, window=excluded.window,last_at=excluded.last_at",
            state.guest.visitorId,
            minute,
            now,
          );
          this.ctx.storage.sql.exec(
            "INSERT INTO receipts VALUES (?,?,?,?,?)",
            state.guest.visitorId,
            message.clientMessageId,
            created.id,
            bodyHash,
            now,
          );
          this.ctx.storage.sql.exec(
            "INSERT INTO chat VALUES (?,?,?,?,?,?)",
            created.id,
            message.clientMessageId,
            created.senderId,
            created.nickname,
            created.body,
            now,
          );
          this.ctx.storage.sql.exec(
            "DELETE FROM chat WHERE id NOT IN (SELECT id FROM chat ORDER BY created_at DESC, id DESC LIMIT 50)",
          );
        });
        this.broadcast({ type: "chat.message", message: created });
      }
      this.persist(ws, state);
    } catch (error) {
      this.persist(ws, state);
      this.send(ws, {
        type: "error",
        code: error instanceof ShowcaseError ? error.code : "INVALID_MESSAGE",
        message:
          error instanceof ShowcaseError
            ? error.message
            : "메시지를 처리하지 못했습니다.",
        ...(clientMessageId ? { clientMessageId } : {}),
      });
    }
  }
  webSocketClose(ws: WebSocket) {
    this.remove(ws);
  }
  webSocketError(ws: WebSocket) {
    this.remove(ws);
  }
  async alarm() {
    const now = Date.now();
    for (const [ws, state] of this.connections) {
      const last =
        this.ctx.getWebSocketAutoResponseTimestamp(ws)?.getTime() ??
        state.joinedAt;
      if (now - last >= 90000) {
        this.remove(ws);
        ws.close(4000, "Connection timed out");
      }
    }
    this.ctx.storage.sql.exec(
      "DELETE FROM chat WHERE created_at<=?",
      now - DAY,
    );
    this.ctx.storage.sql.exec(
      "DELETE FROM receipts WHERE created_at<=?",
      now - DAY,
    );
    this.ctx.storage.sql.exec(
      "DELETE FROM chat_limits WHERE last_at<=?",
      now - DAY,
    );
    this.ctx.storage.sql.exec("DELETE FROM mutes WHERE until_at<=?", now);
    if (this.connections.size) await this.ctx.storage.setAlarm(now + 30000);
    else {
      const row = this.ctx.storage.sql
        .exec<{ oldest: number | null }>(
          "SELECT MIN(created_at) AS oldest FROM receipts",
        )
        .toArray()[0];
      if (row?.oldest)
        await this.ctx.storage.setAlarm(Math.max(now + 1000, row.oldest + DAY));
    }
  }
  private async control(request: Request): Promise<Response> {
    const body = JSON.parse(await readBody(request));
    if (body.action === "enabled" && typeof body.enabled === "boolean") {
      this.enabled = body.enabled;
      if (!this.enabled) {
        this.broadcast({
          type: "error",
          code: "ROOM_CLOSED",
          message: "전시장이 잠시 쉬어갑니다. 작품 목록을 이용해 주세요.",
        });
        for (const ws of this.connections.keys()) ws.close(4005, "Room closed");
        this.connections.clear();
      }
      return Response.json({ ok: true });
    }
    const action = ModerationSchema.parse(body);
    if (action.action === "chat.hide") {
      this.ctx.storage.sql.exec("DELETE FROM chat WHERE id=?", action.id);
      this.broadcast({ type: "chat.removed", id: action.id });
    } else if (
      action.action === "player.mute" ||
      action.action === "player.unmute"
    ) {
      const connection = [...this.connections.values()].find(
        (c) => c.player.id === action.id,
      );
      if (!connection)
        throw new ShowcaseError(
          404,
          "NOT_FOUND",
          "관람객이 이미 퇴장했습니다.",
        );
      if (action.action === "player.mute")
        this.ctx.storage.sql.exec(
          "INSERT INTO mutes VALUES (?,?) ON CONFLICT(visitor) DO UPDATE SET until_at=excluded.until_at",
          connection.guest.visitorId,
          Date.now() + 600000,
        );
      else
        this.ctx.storage.sql.exec(
          "DELETE FROM mutes WHERE visitor=?",
          connection.guest.visitorId,
        );
    } else
      throw new ShowcaseError(
        400,
        "INVALID_INPUT",
        "지원하지 않는 관리 동작입니다.",
      );
    return Response.json({ ok: true });
  }
}
