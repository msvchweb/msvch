import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import path from "node:path";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";

// Only the isolated test process uses this local identity service.
const identity = createServer((req, res) => {
  res.setHeader("content-type", "application/json");
  const user = /^Bearer teamgame-test-(host|other|member)$/.exec(
    req.headers.authorization ?? "",
  )?.[1];
  if (req.url === "/auth/v1/user" && user)
    res.end(JSON.stringify({ id: user, role: "authenticated" }));
  else if (req.url?.startsWith("/rest/v1/profiles") && user)
    res.end(JSON.stringify({ role: user === "member" ? "member" : "staff" }));
  else if (req.url?.startsWith("/rest/v1/")) res.end("[]");
  else {
    res.statusCode = 401;
    res.end(JSON.stringify({ error: "signed out" }));
  }
});
await new Promise((resolve) => identity.listen(3192, "127.0.0.1", resolve));
const secret = randomUUID();
const emulator = new Miniflare(
  convertV4MiniflareOptions({
    modules: true,
    scriptPath: path.resolve("dist/index.js"),
    cf: false,
    unsafeEphemeralDurableObjects: true,
    host: "127.0.0.1",
    port: 3191,
    compatibilityDate: "2026-11-12",
    durableObjects: { ROOMS: { className: "TeamRoom", useSQLite: true } },
    bindings: {
      TEAMGAME_SECRET: secret,
      ALLOWED_ORIGINS: "http://127.0.0.1:3190",
    },
  }),
);
await emulator.ready;
const next = spawn(
  process.execPath,
  [
    "node_modules/next/dist/bin/next",
    "dev",
    "--webpack",
    "--hostname",
    "127.0.0.1",
    "--port",
    "3190",
  ],
  {
    cwd: path.resolve("../.."),
    stdio: "inherit",
    windowsHide: true,
    env: {
      ...process.env,
      NEXT_TELEMETRY_DISABLED: "1",
      TEAMGAME_SECRET: secret,
      TEAMGAME_WORKER_URL: "http://127.0.0.1:3191",
      NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:3192",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "teamgame-test",
      SUPABASE_SERVICE_ROLE_KEY: "teamgame-test",
    },
  },
);
next.on("exit", async (code) => {
  identity.close();
  await emulator.dispose();
  process.exitCode = code ?? 1;
});
for (const signal of ["SIGTERM", "SIGINT"])
  process.on(signal, () => next.kill());
