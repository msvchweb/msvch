import { SELF } from "cloudflare:test";
import { expect, it } from "vitest";
import { mac, type Envelope } from "../../../shared/teamgame/service";
import type { Snapshot } from "../../../shared/teamgame/protocol";

const secret = "test-only-key-for-local-worker-testing";
const host: Envelope["actor"] = { id: "host", role: "host" };
const display: Envelope["actor"] = { id: "", role: "display" };
function roomPath() {
  return "/" + crypto.randomUUID().slice(0, 8).toUpperCase();
}
async function call(
  path: string,
  operation: Envelope["operation"],
  actor = host,
  expires = Date.now() + 30000,
) {
  const body = JSON.stringify({ actor, operation, expires });
  const signature = await mac(secret, path + body);
  return SELF.fetch("https://worker.test" + path, {
    method: "POST",
    body,
    headers: { "X-Signature": signature },
  });
}
async function create() {
  const path = roomPath();
  const op = {
    kind: "create" as const,
    requestId: crypto.randomUUID(),
    teams: ["산", "바다"],
    game: 2,
  };
  expect((await call(path, op)).status).toBe(200);
  return { path, op };
}
async function connectPlayer(path: string, actor: Envelope["actor"]) {
  const { ticket } = await (
    await call(path, { kind: "ticket" }, actor)
  ).json<{ ticket: string }>();
  const response = await SELF.fetch("https://worker.test" + path, {
    headers: {
      Upgrade: "websocket",
      Origin: "http://localhost:3100",
      "Sec-WebSocket-Protocol": "teamgame, " + ticket,
    },
  });
  expect(response.status).toBe(101);
  const socket = response.webSocket!;
  socket.accept();
  return socket;
}

it("isolates the display, host and individual player ticket budgets", async () => {
  const { path } = await create();
  const first = { id: "first", role: "player" as const };
  const second = { id: "second", role: "player" as const };
  for (const actor of [first, second])
    await call(path, { kind: "join", team: 0 }, actor);
  const issue = async (actor: Envelope["actor"]) =>
    (await call(path, { kind: "ticket" }, actor)).status;
  for (let i = 0; i < 18; i++) expect(await issue(display)).toBe(200);
  expect(await issue(display)).toBe(429);
  for (let i = 0; i < 3; i++) expect(await issue(first)).toBe(200);
  expect(await issue(first)).toBe(429);
  expect(await issue(second)).toBe(200);
  expect(await issue(host)).toBe(200);
});

it("counts a replaced socket once and limits requests even after tickets are used", async () => {
  const { path } = await create();
  const actor = { id: "phone", role: "player" as const };
  const status = async () => (await call(path, { kind: "status" })).json<Snapshot>();
  await call(path, { kind: "join", team: 1 }, actor);
  expect((await status()).teams[1].connected).toBe(0);
  const sockets: WebSocket[] = [];
  for (let i = 0; i < 8; i++) sockets.push(await connectPlayer(path, actor));
  expect((await status()).teams[1].connected).toBe(1);
  expect((await call(path, { kind: "ticket" }, actor)).status).toBe(429);
  expect((await call(path, { kind: "ticket" }, host)).status).toBe(200);
  sockets.at(-1)!.close(1000);
  for (let i = 0; i < 10; i++) {
    if ((await status()).teams[1].connected === 0) break;
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  expect((await status()).teams[1].connected).toBe(0);
});
it("rejects unsigned and expired requests", async () => {
  const path = roomPath();
  expect(
    (
      await SELF.fetch("https://worker.test" + path, {
        method: "POST",
        body: "{}",
      })
    ).status,
  ).toBe(403);
  expect(
    (await call(path, { kind: "status" }, host, Date.now() - 100)).status,
  ).toBe(403);
});
it("creates once, refuses a code collision and enforces ownership", async () => {
  const { path, op } = await create();
  expect((await call(path, op)).status).toBe(200);
  expect(
    (await call(path, { ...op, requestId: crypto.randomUUID() })).status,
  ).toBe(409);
  expect(
    (await call(path, { kind: "status" }, { ...host, id: "other" })).status,
  ).toBe(403);
  const guest = { role: "player" as const, id: "new" };
  expect((await call(path, { kind: "ticket" }, guest)).status).toBe(401);
  expect(
    Object.keys(
      await (await call(path, { kind: "status" }, guest)).json<object>(),
    ).sort(),
  ).toEqual(["phase", "teams"]);
  expect(
    (
      await call(
        path,
        {
          kind: "command",
          type: "close",
          requestId: crypto.randomUUID(),
          expectedRevision: 1,
        },
        display,
      )
    ).status,
  ).toBe(403);
});
it("allocates the last place once for concurrent requests", async () => {
  const { path } = await create();
  const join = (i: number) =>
    call(path, { kind: "join", team: i % 2 }, { role: "player", id: "p" + i });
  for (let i = 0; i < 39; i++) expect((await join(i)).status).toBe(200);
  const last = await Promise.all([join(39), join(40)]);
  expect(last.map((r) => r.status).sort()).toEqual([200, 409]);
  const state = await (await join(0)).json<Snapshot>();
  expect(state.teams.reduce((n, t) => n + t.count, 0)).toBe(40);
});
it("checks browser origin and consumes a socket ticket exactly once", async () => {
  const { path } = await create();
  const { ticket } = await (
    await call(path, { kind: "ticket" }, display)
  ).json<{ ticket: string }>();
  function open(origin = "http://localhost:3100") {
    return SELF.fetch("https://worker.test" + path, {
      headers: {
        Upgrade: "websocket",
        Origin: origin,
        "Sec-WebSocket-Protocol": "teamgame, " + ticket,
      },
    });
  }
  expect((await open("https://other.test")).status).toBe(403);
  const response = await open();
  expect(response.status).toBe(101);
  response.webSocket!.accept();
  expect((await open()).status).toBe(401);
  response.webSocket!.close(1000);
});
