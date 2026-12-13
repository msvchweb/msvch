import { DurableObject } from "cloudflare:workers";
import {
  parseGuideMention,
  type GuideChatContext,
  GUIDE_ANNOUNCEMENT_INTERVAL_MS,
  GUIDE_ANNOUNCEMENTS,
  GUIDE_REPLY_QUIET_MS,
  GUIDE_WELCOME_DELAY_MS,
  SHOWCASE_GUIDE,
} from "../../../shared/showcase/guide";
import type {
  ChatMessage,
  GuestSession,
  PlayerState,
  ServerMessage,
} from "../../../shared/showcase/protocol";
import {
  ClientMessageSchema,
  GuideChatContextSchema,
  GuideChatReplySchema,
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
type GuideSchedule = {
  next_at: number | null;
  next_index: number;
  last_reply_at: number | null;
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
    ctx.storage.sql.exec(
      "CREATE TABLE IF NOT EXISTS guide_requests (message_id TEXT PRIMARY KEY, created_at INTEGER NOT NULL, answered INTEGER NOT NULL DEFAULT 0)",
    );
    ctx.storage.sql.exec(
      "CREATE TABLE IF NOT EXISTS guide_announcements (id INTEGER PRIMARY KEY CHECK (id=1), next_at INTEGER, next_index INTEGER NOT NULL DEFAULT 0, last_reply_at INTEGER)",
    );
    ctx.storage.sql.exec(
      "INSERT OR IGNORE INTO guide_announcements (id,last_reply_at) VALUES (1,(SELECT MAX(created_at) FROM chat WHERE sender_id=?))",
      SHOWCASE_GUIDE.id,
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
  private storeChat(message: ChatMessage) {
    this.ctx.storage.sql.exec(
      "INSERT INTO chat VALUES (?,?,?,?,?,?)",
      message.id,
      message.clientMessageId,
      message.senderId,
      message.nickname,
      message.body,
      message.createdAt,
    );
    this.ctx.storage.sql.exec(
      "DELETE FROM chat WHERE id NOT IN (SELECT id FROM chat ORDER BY created_at DESC, id DESC LIMIT 50)",
    );
  }
  private guideSchedule() {
    return this.ctx.storage.sql.exec<GuideSchedule>(
      "SELECT next_at, next_index, last_reply_at FROM guide_announcements WHERE id=1",
    ).one();
  }
  private startGuideAnnouncements(now: number) {
    this.ctx.storage.sql.exec(
      "UPDATE guide_announcements SET next_at=?, next_index=0 WHERE id=1 AND next_at IS NULL",
      now + GUIDE_WELCOME_DELAY_MS,
    );
  }
  private stopGuideAnnouncements() {
    this.ctx.storage.sql.exec(
      "UPDATE guide_announcements SET next_at=NULL, next_index=0 WHERE id=1 AND next_at IS NOT NULL",
    );
  }
  private publishDueGuideAnnouncement(now: number) {
    const schedule = this.guideSchedule();
    if (schedule.next_at === null) {
      this.startGuideAnnouncements(now);
      return;
    }
    if (schedule.next_at > now) return;
    if (schedule.last_reply_at !== null && schedule.last_reply_at + GUIDE_REPLY_QUIET_MS > now) {
      this.ctx.storage.sql.exec(
        "UPDATE guide_announcements SET next_at=? WHERE id=1",
        schedule.last_reply_at + GUIDE_REPLY_QUIET_MS,
      );
      return;
    }

    const id = crypto.randomUUID();
    const message: ChatMessage = {
      id,
      clientMessageId: id,
      senderId: SHOWCASE_GUIDE.id,
      nickname: SHOWCASE_GUIDE.name,
      body: GUIDE_ANNOUNCEMENTS[schedule.next_index],
      createdAt: now,
    };
    const nextIndex = schedule.next_index === GUIDE_ANNOUNCEMENTS.length - 1 ? 1 : schedule.next_index + 1;
    this.ctx.storage.transactionSync(() => {
      this.storeChat(message);
      this.ctx.storage.sql.exec(
        "UPDATE guide_announcements SET next_at=?, next_index=? WHERE id=1",
        now + GUIDE_ANNOUNCEMENT_INTERVAL_MS,
        nextIndex,
      );
    });
    this.broadcast({ type: "chat.message", message, announcement: true });
  }
  private async scheduleNextAlarm(now: number, preserveEarlier = false) {
    const existing = preserveEarlier ? await this.ctx.storage.getAlarm() : null;
    let next: number | null;
    if (this.enabled && this.connections.size) {
      next = Math.min(now + 30_000, this.guideSchedule().next_at ?? Infinity);
    } else {
      const { oldest } = this.ctx.storage.sql.exec<{ oldest: number | null }>(
        "SELECT MIN(created_at) AS oldest FROM (SELECT created_at FROM chat UNION ALL SELECT created_at FROM receipts)",
      ).one();
      next = oldest === null ? null : Math.max(now + 1_000, oldest + DAY);
    }
    if (next !== null && (existing === null || existing > next)) {
      await this.ctx.storage.setAlarm(next);
    }
  }
  private claimGuideQuestion(visitorId: string, clientMessageId: string): GuideChatContext | null {
    if (this.muted(visitorId))
      throw new ShowcaseError(403, "MUTED", "잠시 채팅이 제한되었습니다.");
    const sql = this.ctx.storage.sql;
    const message = sql.exec<Pick<ChatRow, "id" | "body" | "created_at">>(
      "SELECT chat.id, chat.body, chat.created_at FROM receipts JOIN chat ON chat.id=receipts.message_id WHERE receipts.visitor=? AND receipts.client_id=? AND chat.created_at>?",
      visitorId,
      clientMessageId,
      Date.now() - 60_000,
    ).toArray()[0];
    const mention = message && parseGuideMention(message.body);
    if (!mention?.question)
      throw new ShowcaseError(404, "QUESTION_NOT_FOUND", "채팅에 질문을 다시 보내 주세요.");
    const claim = sql.exec(
      "INSERT OR IGNORE INTO guide_requests (message_id, created_at) VALUES (?,?) RETURNING message_id",
      message.id,
      message.created_at,
    ).toArray()[0];
    return claim ? { questionId: message.id, guideId: mention.guide.id, question: mention.question } : null;
  }
  private publishGuideReply(questionId: string, answer: string) {
    const message = this.ctx.storage.transactionSync(() => {
      // Only the accepted message determines the speaker, including after hibernation.
      const original = this.ctx.storage.sql.exec<Pick<ChatRow, "body">>(
        "SELECT body FROM chat WHERE id=?", questionId,
      ).toArray()[0];
      const mention = original && parseGuideMention(original.body);
      if (!mention?.question) return null;
      const claim = this.ctx.storage.sql.exec(
        "UPDATE guide_requests SET answered=1 WHERE message_id=? AND answered=0 AND created_at>? RETURNING message_id",
        questionId,
        Date.now() - 120_000,
      ).toArray()[0];
      if (!claim) return null;
      const reply: ChatMessage = {
        id: crypto.randomUUID(),
        clientMessageId: questionId,
        senderId: mention.guide.id,
        nickname: mention.guide.name,
        body: answer,
        createdAt: Date.now(),
      };
      this.storeChat(reply);
      this.ctx.storage.sql.exec(
        "UPDATE guide_announcements SET last_reply_at=? WHERE id=1",
        reply.createdAt,
      );
      return reply;
    });
    if (message) this.broadcast({ type: "chat.message", message });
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
  private remove(ws: WebSocket, replacing = false) {
    const state = this.connections.get(ws);
    if (!state) return;
    this.connections.delete(ws);
    this.dirty.delete(state.player.connectionId);
    if (!replacing && this.connections.size === 0) this.stopGuideAnnouncements();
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
      if (request.method === "POST" && (url.pathname === "/guide-chat-context" || url.pathname === "/guide-chat-reply")) {
        if (!this.enabled)
          throw new ShowcaseError(409, "ROOM_CLOSED", "지금은 작품 목록으로 관람해 주세요.");
        const body: unknown = JSON.parse(await readBody(request));
        if (url.pathname === "/guide-chat-context") {
          const { visitorId, clientMessageId } = GuideChatContextSchema.parse(body);
          return Response.json(this.claimGuideQuestion(visitorId, clientMessageId));
        }
        const { questionId, answer } = GuideChatReplySchema.parse(body);
        this.publishGuideReply(questionId, answer);
        return Response.json({ ok: true });
      }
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
        this.remove(previous[0], true);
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
      if (this.connections.size === 1) this.startGuideAnnouncements(now);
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
      await this.scheduleNextAlarm(now, true);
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
          this.storeChat(created);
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
      "DELETE FROM guide_requests WHERE created_at<=?",
      now - DAY,
    );
    this.ctx.storage.sql.exec(
      "DELETE FROM chat_limits WHERE last_at<=?",
      now - DAY,
    );
    this.ctx.storage.sql.exec("DELETE FROM mutes WHERE until_at<=?", now);
    if (this.enabled && this.connections.size) this.publishDueGuideAnnouncement(now);
    else this.stopGuideAnnouncements();
    await this.scheduleNextAlarm(now);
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
        this.stopGuideAnnouncements();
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
