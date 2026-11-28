import { env } from "cloudflare:workers";
import { beforeAll, expect, it } from "vitest";
import { evictDurableObject } from "cloudflare:test";
import { signToken } from "../../../shared/showcase/crypto";
import { ROOM_ID, type ServerMessage } from "../../../shared/showcase/protocol";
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
