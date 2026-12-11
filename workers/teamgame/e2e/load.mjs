import { Miniflare, convertV4MiniflareOptions, Log, LogLevel } from "miniflare";
import WebSocket from "ws";
import { createHmac, randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import path from "node:path";
import assert from "node:assert/strict";
// Measure batch-to-next-display latency on loopback, excluding QR and page rendering.
const secret = randomUUID();
const mf = new Miniflare(
  convertV4MiniflareOptions({
    log: new Log(LogLevel.ERROR),
    verbose: true,
    cf: false,
    unsafeEphemeralDurableObjects: true,
    modules: true,
    scriptPath: path.resolve("dist/index.js"),
    compatibilityDate: "2026-11-12",
    durableObjects: { ROOMS: { className: "TeamRoom", useSQLite: true } },
    bindings: {
      TEAMGAME_SECRET: secret,
      ALLOWED_ORIGINS: "http://localhost:3100",
    },
  }),
);
const people = [
  { role: "host", id: "host" },
  { role: "display", id: "" },
  { role: "display", id: "" },
  ...Array.from({ length: 40 }, (_, i) => ({ role: "player", id: "p" + i })),
];
const sockets = [],
  states = [],
  samples = [],
  sentAt = new Map();
let inputs = 0,
  screens = 0,
  issues = 0,
  done = false;
async function run() {
  const url = new URL(
    "/TEST" + Date.now().toString().slice(-4),
    await mf.ready,
  );
  async function call(i, op) {
    const body = JSON.stringify({
      actor: people[i],
      operation: op,
      expires: Date.now() + 30000,
    });
    const sig = createHmac("sha256", secret)
      .update(url.pathname + body)
      .digest("hex");
    const r = await fetch(url, {
      method: "POST",
      body,
      headers: { "X-Signature": sig },
    });
    const reply = await r.text();
    if (!reply.startsWith("{")) throw Error(reply.slice(0, 950));
    const obj = JSON.parse(reply);
    if (!r.ok) throw Error(JSON.stringify(obj));
    return obj;
  }
  const host = (operation) => call(0, operation);
  await host({
    kind: "create",
    requestId: randomUUID(),
    teams: Array.from({ length: 8 }, (_, i) => "T" + i),
  });
  await Promise.all(
    people.slice(3).map((_, i) => call(i + 3, { kind: "join", team: i % 8 })),
  );
  await Promise.all(
    people.map(async (a, i) => {
      const { ticket } = await call(i, { kind: "ticket" });
      const ws = (sockets[i] = new WebSocket(
        url.href.replace("http:", "ws:"),
        ["teamgame", ticket],
        { origin: "http://localhost:3100" },
      ));
      const heartbeat = setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) ws.send("ping");
      }, 5000);
      ws.on("close", () => {
        clearInterval(heartbeat);
        if (!done) issues++;
      });
      ws.on("message", (data) => {
        if (data.toString() === "pong") return;
        const s = (states[i] = JSON.parse(data.toString()));
        if (i === 1) {
          screens++;
          for (const [serial, time] of sentAt)
            if (s.serial >= serial) {
              samples.push(Date.now() - time);
              sentAt.delete(serial);
            }
        }
      });
      await new Promise((resolve, reject) => {
        ws.once("open", resolve);
        ws.once("error", reject);
      });
    }),
  );
  const start = Date.now();
  console.log("connected", sockets.length, new Date().toISOString());
  let rounds = 0;
  while (Date.now() - start < Number(process.argv[2] || 1800) * 1000) {
    const game = [2, 18, 8][rounds % 3];
    const status = await host({ kind: "status" });
    const brief = await host({
      kind: "command",
      type: "select",
      game,
      expectedRevision: status.revision,
      requestId: randomUUID(),
    });
    const begin = await host({
      kind: "command",
      type: "start",
      expectedRevision: brief.revision,
      requestId: randomUUID(),
    });
    let volley = 0;
    while (
      states[0]?.round?.id !== begin.round.id ||
      states[0].phase !== "results"
    ) {
      if (Date.now() > begin.round.endAt + 5000) throw Error("round stalled");
      await delay(550);
      const before = states[0];
      if (before.phase !== "playing") continue;
      const startBatch = Date.now();
      let n = 0;
      for (let i = 3; i < 43; i++) {
        const s = states[i],
          b = s?.me?.board;
        if (!b?.choices?.length || s.phase !== "playing") continue;
        const action =
          game === 2 ? volley % 3 : game === 18 ? volley % 2 : volley % 3;
        sockets[i].send(
          JSON.stringify({
            type: "input",
            roundId: s.round.id,
            seq: s.me.seq + 1,
            action,
            step: b.step,
          }),
        );
        inputs++;
        n++;
      }
      if (n) sentAt.set(before.serial + 1, startBatch);
      volley++;
    }
    rounds++;
    await delay(100);
    assert.equal(states[0].history.length, rounds);
    for (const s of states)
      assert.deepEqual(s.history.at(-1), states[0].history.at(-1));
    const timings = [...samples].sort((a, b) => a - b);
    console.log(
      JSON.stringify({
        rounds,
        seconds: Math.round((Date.now() - start) / 1000),
        inputs,
        screens,
        issues,
        samples: samples.length,
        p95: timings[Math.floor(timings.length * 0.95)],
      }),
    );
  }
  assert.equal(issues, 0, "All clients should stay connected");
  assert.ok(samples.length > 0);
  assert.ok(
    samples.sort((a, b) => a - b)[Math.floor(samples.length * 0.95)] <= 750,
    "Display p95 over 750 ms",
  );
}
run()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    done = true;
    for (const ws of sockets) ws?.close();
    await mf.dispose();
  });
