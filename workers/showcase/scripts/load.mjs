// Local only. Start Next on 3100 and the Worker on 8787 before running.
// node workers/showcase/scripts/load.mjs [seconds=60]
import { chromium, request } from "@playwright/test";
const seconds = Number(process.argv[2] ?? 60);
if (!Number.isInteger(seconds) || seconds < 10 || seconds > 7200)
  throw new Error("Duration must be 10–7200 seconds");
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.goto("http://localhost:3100/ai-course/showcase");
  const tickets = [];
  for (let index = 0; index < 30; index++) {
    const client = await request.newContext({
      baseURL: "http://localhost:3100",
      extraHTTPHeaders: { Origin: "http://localhost:3100" },
    });
    try {
      const session = await client.post("/api/showcase/session", {
        data: { nickname: `부하검증 ${index + 1}`, color: "mint" },
      });
      if (!session.ok()) throw new Error(`Session: ${session.status()}`);
      const response = await client.post("/api/showcase/ticket", { data: {} });
      if (!response.ok()) throw new Error(`Ticket: ${response.status()}`);
      tickets.push(await response.json());
    } finally {
      await client.dispose();
    }
  }
  const result = await page.evaluate(
    async ({ duration, tickets }) => {
      const clients = [],
        errors = [],
        latencies = [];
      let sent = 0,
        received = 0,
        chats = 0;
      const start = performance.now();
      try {
        for (const { ticket, url } of tickets) {
          if (!["127.0.0.1", "localhost"].includes(new URL(url).hostname))
            throw new Error("Only a local Worker is allowed");
          const socket = new WebSocket(
            `${url}?ticket=${encodeURIComponent(ticket)}`,
          );
          const client = {
            socket,
            players: new Map(),
            pending: new Map(),
            selfId: "",
            seq: 0,
            x: 640,
            direction: 1,
          };
          clients.push(client);
          await new Promise((resolve, reject) => {
            const timeout = setTimeout(
              () => reject(new Error("Join timed out")),
              10000,
            );
            socket.onerror = () => {
              clearTimeout(timeout);
              reject(new Error("WebSocket error"));
            };
            socket.onmessage = (event) => {
              if (event.data === "pong") return;
              received++;
              const message = JSON.parse(event.data);
              if (message.type === "room.snapshot") {
                client.selfId = message.selfId;
                message.players.forEach((p) => client.players.set(p.id, p));
                clearTimeout(timeout);
                resolve();
              }
              if (message.type === "players.patch") {
                for (const [id, player] of client.players)
                  if (message.removed.includes(player.connectionId))
                    client.players.delete(id);
                for (const player of message.players) {
                  client.players.set(player.id, player);
                  if (
                    player.id === client.selfId &&
                    client.pending.has(player.seq)
                  ) {
                    latencies.push(
                      performance.now() - client.pending.get(player.seq),
                    );
                    for (const seq of client.pending.keys())
                      if (seq <= player.seq) client.pending.delete(seq);
                  }
                }
              }
              if (message.type === "chat.message") chats++;
              if (message.type === "error") errors.push(message.code);
            };
          });
        }
        const minRoster = Math.min(...clients.map((c) => c.players.size));
        const movement = setInterval(() => {
          for (const c of clients) {
            if (c.x >= 1000) c.direction = -1;
            if (c.x <= 640) c.direction = 1;
            c.x += c.direction * 20;
            c.seq++;
            c.pending.set(c.seq, performance.now());
            c.socket.send(
              JSON.stringify({
                type: "move",
                seq: c.seq,
                x: c.x,
                y: 858,
                direction: c.direction > 0 ? "right" : "left",
                moving: true,
              }),
            );
            sent++;
          }
        }, 250);
        const heartbeat = setInterval(
          () => clients.forEach((c) => c.socket.send("ping")),
          30000,
        );
        const chat = setInterval(
          () =>
            clients.forEach((c, i) => {
              c.socket.send(
                JSON.stringify({
                  type: "chat.send",
                  clientMessageId: crypto.randomUUID(),
                  body: `로컬 부하검증 ${i + 1}`,
                }),
              );
              sent++;
            }),
          15000,
        );
        await new Promise((resolve) => setTimeout(resolve, duration * 1000));
        clearInterval(movement);
        clearInterval(heartbeat);
        clearInterval(chat);
        latencies.sort((a, b) => a - b);
        return {
          clients: clients.length,
          minRoster,
          connected: clients.filter(
            (c) => c.socket.readyState === WebSocket.OPEN,
          ).length,
          seconds: duration,
          elapsedSeconds: Math.round((performance.now() - start) / 1000),
          sent,
          received,
          chatDeliveries: chats,
          errors,
          movementSamples: latencies.length,
          movementP95Ms: Math.round(
            latencies[Math.floor(latencies.length * 0.95)] ?? 0,
          ),
        };
      } finally {
        clients.forEach((c) => c.socket.close());
      }
    },
    { duration: seconds, tickets },
  );
  console.log(JSON.stringify(result, null, 2));
  if (
    result.minRoster !== 30 ||
    result.connected !== 30 ||
    result.errors.length ||
    result.movementSamples < 30
  )
    process.exitCode = 1;
} finally {
  await browser.close();
}
