import { env } from "cloudflare:workers";
import { beforeAll, expect, it, vi } from "vitest";
import { evictDurableObject, runDurableObjectAlarm, runInDurableObject } from "cloudflare:test";
import { signToken } from "../../../shared/showcase/crypto";
import { ROOM_ID, type RoomStatus, type ServerMessage } from "../../../shared/showcase/protocol";
import migration from "../migrations/0001_showcase.sql?raw";
import type { Env } from "../src/env";
const bindings = env as Env;
beforeAll(async () => {
  await bindings.DB.exec(migration.replace(/\n/g, " "));
});
function receive(
  ws: WebSocket,
  type: string,
  matches: (message: ServerMessage) => boolean = () => true,
): Promise<ServerMessage> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      ws.removeEventListener("message", listener);
      reject(new Error(`Missing ${type}`));
    }, 4000);
    function listener(e: MessageEvent) {
      const value = JSON.parse(String(e.data));
      if (value.type === type && matches(value)) {
        clearTimeout(timer);
        ws.removeEventListener("message", listener);
        resolve(value);
      }
    }
    ws.addEventListener("message", listener);
  });
}
async function join(
  room: DurableObjectStub,
  visitorId = crypto.randomUUID(),
  position?: { x: number; y: number },
) {
  const token = await signToken(
    {
      aud: "room",
      exp: Date.now() + 60000,
      roomId: ROOM_ID,
      protocolVersion: 1,
      guest: {
        visitorId,
        nickname: "방문자",
        color: "mint",
        expiresAt: Date.now() + 60000,
      },
    },
    bindings.SHOWCASE_TICKET_SECRET,
  );
  const url = new URL(`https://showcase.test/room?ticket=${token}`);
  if (position) {
    url.searchParams.set("x", String(position.x));
    url.searchParams.set("y", String(position.y));
  }
  const response = await room.fetch(url, {
    headers: { Upgrade: "websocket", Origin: "http://localhost:3100" },
  });
  expect(response.status).toBe(101);
  const ws = response.webSocket!;
  const snapshot = receive(ws, "room.snapshot");
  ws.accept();
  return { ws, snapshot: await snapshot, visitorId };
}

function guideSchedule(room: DurableObjectStub) {
  return runInDurableObject(room, (_, state) =>
    state.storage.sql.exec<{ next_at: number | null; next_index: number; last_reply_at: number | null }>(
      "SELECT next_at, next_index, last_reply_at FROM guide_announcements WHERE id=1",
    ).one(),
  );
}

function makeAnnouncementOverdue(room: DurableObjectStub, overdueBy = 1) {
  return runInDurableObject(room, (_, state) => {
    state.storage.sql.exec("UPDATE guide_announcements SET next_at=? WHERE id=1", Date.now() - overdueBy);
  });
}

async function runAlarmAt(room: DurableObjectStub, time: number) {
  vi.useFakeTimers({ toFake: ["Date"] });
  try {
    vi.setSystemTime(time);
    expect(await runDurableObjectAlarm(room)).toBe(true);
  } finally {
    vi.useRealTimers();
  }
}

function notice(ws: WebSocket) {
  return receive(ws, "chat.message", (event) =>
    event.type === "chat.message" && "announcement" in event,
  );
}

it("keeps the first guide welcome schedule through joins and tab replacement", async () => {
  const room = bindings.ROOMS.get(bindings.ROOMS.newUniqueId());
  const first = await join(room);
  if (first.snapshot.type !== "room.snapshot") throw new Error("Missing snapshot");
  const firstDue = first.snapshot.serverTime + 15_000;
  try {
    expect(await guideSchedule(room)).toMatchObject({ next_at: firstDue, next_index: 0 });
    expect(await runInDurableObject(room, (_, state) => state.storage.getAlarm())).toBe(firstDue);
    const replacement = await join(room, first.visitorId);
    const second = await join(room);
    try {
      expect(await guideSchedule(room)).toMatchObject({ next_at: firstDue, next_index: 0 });
      expect(await runInDurableObject(room, (_, state) => state.storage.getAlarm())).toBe(firstDue);
    } finally {
      replacement.ws.close();
      second.ws.close();
    }
    await expect.poll(() => guideSchedule(room)).toMatchObject({ next_at: null, next_index: 0 });
    await runAlarmAt(room, firstDue);
    expect((await (await room.fetch("https://internal/state")).json<RoomStatus>()).recentChat).toEqual([]);
    const later = await join(room);
    try {
      if (later.snapshot.type !== "room.snapshot") throw new Error("Missing snapshot");
      expect(await guideSchedule(room)).toMatchObject({
        next_at: later.snapshot.serverTime + 15_000,
        next_index: 0,
      });
    } finally {
      later.ws.close();
    }
  } finally {
    first.ws.close();
  }
});

it("broadcasts guide notices once, continues the rotation after eviction, and expires the idle history", async () => {
  const room = bindings.ROOMS.get(bindings.ROOMS.newUniqueId());
  const [first, second] = await Promise.all([join(room), join(room)]);
  try {
    const due = (await guideSchedule(room)).next_at!;
    await runAlarmAt(room, due - 1);
    expect((await (await room.fetch("https://internal/state")).json<RoomStatus>()).recentChat).toEqual([]);
    const welcome = Promise.all([notice(first.ws), notice(second.ws)]);
    await runAlarmAt(room, due);
    const [left, right] = await welcome;
    expect(left).toEqual(right);
    expect(left).toMatchObject({
      announcement: true,
      message: { nickname: "명비AI", body: expect.stringContaining("안녕하세요, 명비AI예요!") },
    });
    expect(await guideSchedule(room)).toMatchObject({ next_at: due + 90_000, next_index: 1 });

    await evictDurableObject(room);
    await runAlarmAt(room, due + 1);
    let history = (await (await room.fetch("https://internal/state")).json<RoomStatus>()).recentChat;
    expect(history).toHaveLength(1);

    for (const [index, excerpt] of ["직접 체험", "방명록", "작품 목록", "@명비AI", "직접 체험"].entries()) {
      await makeAnnouncementOverdue(room, index === 0 ? 180_000 : 1);
      const delivered = notice(second.ws);
      await runAlarmAt(room, due + index + 2);
      expect(await delivered).toMatchObject({ message: { body: expect.stringContaining(excerpt) } });
      history = (await (await room.fetch("https://internal/state")).json<RoomStatus>()).recentChat;
      expect(history).toHaveLength(index + 2);
      expect((await guideSchedule(room)).next_at).toBe(history.at(-1)!.createdAt + 90_000);
    }
    const last = history.at(-1)!;
    const later = await join(room);
    if (later.snapshot.type !== "room.snapshot") throw new Error("Missing snapshot");
    expect(later.snapshot.recentChat.at(-1)).toEqual(last);
    later.ws.close();
    await room.fetch("https://internal/control", {
      method: "POST", body: JSON.stringify({ action: "enabled", enabled: false }),
    });
    expect(await guideSchedule(room)).toMatchObject({ next_at: null, next_index: 0 });
    await runAlarmAt(room, Date.now());
    const firstExpiry = history[0].createdAt + 86_400_000;
    expect(await runInDurableObject(room, (_, state) => state.storage.getAlarm())).toBe(firstExpiry);
    await runAlarmAt(room, last.createdAt + 86_400_000);
    expect((await (await room.fetch("https://internal/state")).json<RoomStatus>()).recentChat).toEqual([]);
  } finally {
    first.ws.close();
    second.ws.close();
  }
});

it("persists an accepted move in snapshots, rejects teleporting, and keeps valid visitors usable after malformed input", async () => {
  const room = bindings.ROOMS.get(bindings.ROOMS.newUniqueId());
  const a = await join(room);
  const move = {
    type: "move",
    seq: 1,
    x: 642,
    y: 858,
    direction: "right",
    moving: false,
  };
  const moved = receive(a.ws, "players.patch");
  a.ws.send(JSON.stringify(move));
  await moved;
  const b = await join(room);
  if (
    b.snapshot.type !== "room.snapshot" ||
    a.snapshot.type !== "room.snapshot"
  )
    throw new Error("Missing snapshot");
  const selfId = a.snapshot.selfId;
  expect(b.snapshot.players.find((p) => p.id === selfId)).toMatchObject({
    x: 642,
    seq: 1,
  });
  const rejected = receive(a.ws, "players.patch");
  a.ws.send(JSON.stringify({ ...move, seq: 2, x: 1100 }));
  expect(await rejected).toMatchObject({
    players: [expect.objectContaining({ x: 642, seq: 1 })],
  });
  const invalid = receive(a.ws, "error");
  a.ws.send("x".repeat(5000));
  expect(await invalid).toMatchObject({ code: "INVALID_MESSAGE" });
  const heard = receive(b.ws, "chat.message");
  a.ws.send(
    JSON.stringify({
      type: "chat.send",
      clientMessageId: crypto.randomUUID(),
      body: "연결 유지",
    }),
  );
  expect(await heard).toMatchObject({ message: { body: "연결 유지" } });
  a.ws.close();
  b.ws.close();
});
it("includes stationary visitors in a new arrival's snapshot and replaces a duplicate browser", async () => {
  const room = bindings.ROOMS.get(bindings.ROOMS.newUniqueId());
  const first = await join(room);
  const second = await join(room);
  expect(second.snapshot).toMatchObject({
    type: "room.snapshot",
    players: expect.arrayContaining([
      expect.objectContaining({ x: 640, y: 858 }),
    ]),
  });
  if (second.snapshot.type === "room.snapshot")
    expect(second.snapshot.players).toHaveLength(2);
  const replacement = await join(room, first.visitorId);
  if (replacement.snapshot.type === "room.snapshot")
    expect(replacement.snapshot.players).toHaveLength(2);
  second.ws.close();
  replacement.ws.close();
  first.ws.close();
});
it("relays a valid walk when delayed moves arrive together", async () => {
  const room = bindings.ROOMS.get(bindings.ROOMS.newUniqueId());
  const walker = await join(room);
  const observer = await join(room);
  const seen = receive(observer.ws, "players.patch", (message) =>
    message.type === "players.patch" && message.players.some((p) => p.seq > 0),
  );
  try {
    for (const [seq, x] of [[1, 680], [2, 720], [3, 760]]) {
      walker.ws.send(JSON.stringify({
        type: "move", seq, x, y: 858, direction: "right", moving: true,
      }));
    }
    expect(await seen).toMatchObject({
      players: [expect.objectContaining({ x: 760, seq: 3 })],
    });
  } finally {
    walker.ws.close();
    observer.ws.close();
  }
});
it("accepts a walk around a booth corner between position updates", async () => {
  const room = bindings.ROOMS.get(bindings.ROOMS.newUniqueId());
  const walker = await join(room, undefined, { x: 547, y: 733 });
  try {
    const moved = receive(walker.ws, "players.patch", (message) =>
      message.type === "players.patch" && message.players.some((p) => p.x !== 547 || p.y !== 733),
    );
    walker.ws.send(JSON.stringify({
      type: "move", seq: 1, x: 581, y: 685, direction: "up", moving: true,
    }));
    expect(await moved).toMatchObject({ players: [expect.objectContaining({ x: 581, y: 685 })] });
  } finally {
    walker.ws.close();
  }
});
it("broadcasts chat once, acknowledges a retry, and preserves moderation on rejoin", async () => {
  const room = bindings.ROOMS.get(bindings.ROOMS.newUniqueId());
  const a = await join(room);
  const b = await join(room);
  const sent = {
    type: "chat.send",
    clientMessageId: crypto.randomUUID(),
    body: "안녕하세요",
  };
  const heard = receive(b.ws, "chat.message");
  a.ws.send(JSON.stringify(sent));
  expect(await heard).toMatchObject({
    message: { body: "안녕하세요", senderId: expect.any(String) },
  });
  const ack = receive(a.ws, "chat.ack");
  a.ws.send(JSON.stringify(sent));
  expect(await ack).toMatchObject({ clientMessageId: sent.clientMessageId });
  const selfId = a.snapshot.type === "room.snapshot" ? a.snapshot.selfId : "";
  await room.fetch("https://internal/control", {
    method: "POST",
    body: JSON.stringify({ action: "player.mute", id: selfId }),
  });
  const rejoined = await join(room, a.visitorId);
  const muted = receive(rejoined.ws, "error");
  rejoined.ws.send(
    JSON.stringify({ ...sent, clientMessageId: crypto.randomUUID() }),
  );
  expect(await muted).toMatchObject({ code: "MUTED" });
  a.ws.close();
  b.ws.close();
  rejoined.ws.close();
});

it.each([
  ["@명비AI", "showcase-guide", "명비AI"],
  ["@목사님", "showcase-pastor", "이양재 목사 AI"],
])("publishes exactly one reply from the speaker addressed by %s", async (prefix, guideId, name) => {
  const room = bindings.ROOMS.get(bindings.ROOMS.newUniqueId());
  const asker = await join(room);
  const observer = await join(room);
  const clientMessageId = crypto.randomUUID();
  const call = (path: string, body: unknown) => room.fetch(`https://internal/${path}`, {
    method: "POST",
    body: JSON.stringify(body),
  });
  try {
    const question = receive(observer.ws, "chat.message");
    asker.ws.send(JSON.stringify({
      type: "chat.send", clientMessageId, body: `${prefix} 작품은 어디에 있나요?`,
    }));
    const event = await question;
    if (event.type !== "chat.message") throw new Error("Missing question");

    const claim = (visitorId: string) => call("guide-chat-context", { visitorId, clientMessageId });
    expect((await claim(observer.visitorId)).status).toBe(404);
    expect(await (await claim(asker.visitorId)).json()).toEqual({
      questionId: event.message.id,
      guideId,
      question: "작품은 어디에 있나요?",
    });
    expect(await (await claim(asker.visitorId)).json()).toBeNull();

    const reply = receive(observer.ws, "chat.message", (message) =>
      message.type === "chat.message" && message.message.nickname === name,
    );
    const answer = { questionId: event.message.id, answer: "1번 부스에서 보실 수 있어요." };
    expect((await call("guide-chat-reply", answer)).status).toBe(200);
    const delivered = await reply;
    expect(delivered).toMatchObject({ message: { senderId: guideId, nickname: name, body: answer.answer } });
    if (delivered.type !== "chat.message") throw new Error("Missing reply");
    const answeredAt = delivered.message.createdAt;
    expect((await call("guide-chat-reply", answer)).status).toBe(200);
    expect((await guideSchedule(room)).last_reply_at).toBe(answeredAt);
    const later = await join(room);
    try {
      if (later.snapshot.type !== "room.snapshot") throw new Error("Missing snapshot");
      expect(later.snapshot.recentChat.map((message) => message.body)).toEqual([
        `${prefix} 작품은 어디에 있나요?`,
        answer.answer,
      ]);
    } finally {
      later.ws.close();
    }
    await runAlarmAt(room, answeredAt + 29_000);
    expect(await guideSchedule(room)).toMatchObject({ next_at: answeredAt + 30_000, next_index: 0 });
    expect((await (await room.fetch("https://internal/state")).json<RoomStatus>()).recentChat).toHaveLength(2);
    const welcome = notice(observer.ws);
    await runAlarmAt(room, answeredAt + 30_000);
    expect(await welcome).toMatchObject({
      message: { body: expect.stringContaining("안녕하세요, 명비AI예요!") },
    });
  } finally {
    asker.ws.close();
    observer.ws.close();
  }
});
it("restores stationary avatars and chat after hibernation", async () => {
  const room = bindings.ROOMS.get(bindings.ROOMS.newUniqueId());
  const first = await join(room);
  const sent = receive(first.ws, "chat.message");
  first.ws.send(
    JSON.stringify({
      type: "chat.send",
      clientMessageId: crypto.randomUUID(),
      body: "휴면 전 대화",
    }),
  );
  await sent;
  await evictDurableObject(room);
  const second = await join(room);
  if (second.snapshot.type !== "room.snapshot")
    throw new Error("Missing snapshot");
  expect(second.snapshot.players).toHaveLength(2);
  expect(second.snapshot.recentChat).toEqual([
    expect.objectContaining({ body: "휴면 전 대화" }),
  ]);
  first.ws.close();
  second.ws.close();
});
it("admits at most 30 participants and reports a full room over WebSocket", async () => {
  const room = bindings.ROOMS.get(bindings.ROOMS.newUniqueId());
  const guests = await Promise.all(
    Array.from({ length: 30 }, () => join(room)),
  );
  const ticket = await signToken(
    {
      aud: "room",
      exp: Date.now() + 60000,
      roomId: ROOM_ID,
      protocolVersion: 1,
      guest: {
        visitorId: crypto.randomUUID(),
        nickname: "초과 관람객",
        color: "mint",
        expiresAt: Date.now() + 60000,
      },
    },
    bindings.SHOWCASE_TICKET_SECRET,
  );
  const response = await room.fetch(
    `https://showcase.test/room?ticket=${ticket}`,
    { headers: { Upgrade: "websocket", Origin: "http://localhost:3100" } },
  );
  const socket = response.webSocket!;
  const full = receive(socket, "error");
  socket.accept();
  expect(await full).toMatchObject({ code: "ROOM_FULL" });
  const state = (await (await room.fetch("https://internal/state")).json()) as {
    players: unknown[];
  };
  expect(state.players).toHaveLength(30);
  for (const guest of guests) guest.ws.close();
  socket.close();
});
