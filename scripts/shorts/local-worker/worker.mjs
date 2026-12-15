import { createHash } from "node:crypto";
import { openAsBlob } from "node:fs";
import { access, mkdir, readFile, rename, stat } from "node:fs/promises";
import { join } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { ffmpeg, model, root, tool, toolsReady, renderClip } from "./media.mjs";
import { MODEL, normalizeWords, selectClips } from "./selection.mjs";
import { downloadYoutube } from "./youtube.mjs";
import { transcribe } from "./speech.mjs";
import { createServer } from "node:net";

const state = process.env.SHORTS_PC_STATE ?? join(process.env.LOCALAPPDATA ?? root, "MsvchShorts");
const settings = JSON.parse(await readFile(join(state, "settings.json"), "utf8").then((s) => s.replace(/^\uFEFF/, "")));
const origin = new URL(settings.site);
if (origin.protocol !== "https:" && origin.hostname !== "localhost") throw new Error("invalid_site");
const api = new URL("/api/shorts/worker", origin);

async function request(action, payload, token, signal) {
  const res = await fetch(api, { method: "POST", redirect: "error",
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) },
    body: JSON.stringify({ action, ...payload }),
    signal: AbortSignal.any([AbortSignal.timeout(30000), ...(signal ? [signal] : [])]),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error ?? "server_" + res.status);
  return json;
}

async function credential(name) {
  const response = await tool("powershell.exe", ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "RemoteSigned", "-File",
    join(root, "credential.ps1"), "-State", state, "-Name", name], undefined, 15000);
  return response.trim();
}

async function produce(job, token, key) {
  const controller = new AbortController();
  const { signal } = controller;
  const identity = { attemptId: job.attemptId, lease: job.lease };
  // Server leases last two minutes. Stop locally before a disconnected job can be reclaimed.
  const leaseTimer = setTimeout(() => controller.abort(), 110000);
  let pulseBusy = false;
  const pulse = setInterval(async () => {
    if (pulseBusy) return;
    pulseBusy = true;
    try {
      await request("heartbeat", identity, token, signal);
      leaseTimer.refresh();
    } catch (error) {
      if (["lease_lost", "device_unauthorized"].includes(error.message)) controller.abort();
    } finally { pulseBusy = false; }
  }, 25000);
  const stage = (stage) => {
    console.log(new Date().toISOString(), job.attemptId, stage);
    return request("stage", { ...identity, stage }, token, signal);
  };
  let completing = false;
  try {
    const jobDir = join(state, "work", job.jobId);
    const renderDir = join(jobDir, job.attemptId, job.lease);
    await mkdir(renderDir, { recursive: true });
    await stage("downloading");
    const source = await downloadYoutube(job, jobDir, renderDir, signal);
    const fingerprint = await stat(source);
    const cacheId = createHash("sha256").update(JSON.stringify([job.videoId, source, fingerprint.size,
      fingerprint.mtimeMs, model, (await stat(join(model, "model.bin"))).mtimeMs, "ko-int8-v1"])).digest("hex");
    const transcript = join(jobDir, "transcript-" + cacheId + ".json");
    await stage("transcribing");
    if (!(await access(transcript).then(() => true, () => false))) {
      const audio = join(renderDir, "source.wav");
      await tool(ffmpeg, ["-y", "-v", "error", "-i", source, "-vn", "-ac", "1", "-ar", "16000", audio], signal);
      const temporary = join(renderDir, "transcript.json");
      await transcribe(audio, temporary, signal, settings.speechMode);
      if (signal.aborted) throw new Error("work_stopped");
      await rename(temporary, transcript);
    }
    const words = normalizeWords(JSON.parse(await readFile(transcript, "utf8")));
    await stage("selecting");
    const choices = await selectClips(words, job.count, key, signal);
    const clips = [];
    for (const choice of choices) {
      await stage("editing");
      const index = clips.length;
      const file = await renderClip(source, join(renderDir, String(index)), choice, signal);
      await stage("uploading");
      const grant = await request("upload", { ...identity, index, bytes: file.bytes }, token, signal);
      const upload = await fetch(grant.uploadUrl, { method: "PUT", headers: grant.headers,
        redirect: "error", body: await openAsBlob(file.output, { type: "video/mp4" }),
        signal: AbortSignal.any([signal, AbortSignal.timeout(240000)]) });
      if (!upload.ok && upload.status !== 412) throw new Error("clip_upload_failed");
      clips.push({ index, bytes: file.bytes, start: choice.start, end: choice.end,
        duration: file.duration, title: choice.title, hook: choice.hook,
        transcript: choice.words.map((word) => word.text).join(" ") });
    }
    completing = true;
    const finish = () => request("complete", { ...identity, clips }, token, signal);
    for (let attempt = 0; ; attempt++) {
      try { await finish(); break; }
      catch (error) {
        if (attempt >= 2 || signal.aborted || error.message === "lease_lost") throw error;
        await wait(1500 * (attempt + 1), undefined, { signal });
      }
    }
  } catch (error) {
    const reason = typeof error.message === "string" && /^[a-z0-9_]{1,80}$/.test(error.message)
      ? error.message : "processing_failed";
    console.error(new Date().toISOString(), reason);
    if ((!completing || reason === "clip_upload_unverified") && !signal.aborted && reason !== "lease_lost")
      await request("fail", { ...identity, reason }, token).catch(() => {});
  } finally {
    clearInterval(pulse);
    clearTimeout(leaseTimer);
  }
}

if (process.argv[2] === "register") {
  const code = process.argv[3];
  if (!/^[A-F0-9]{12}$/.test(code ?? "")) throw new Error("invalid_registration_code");
  const { token } = await request("pair", { code });
  process.stdout.write(token);
} else {
  if (process.platform === "win32") {
    const lock = createServer(socket => socket.destroy());
    lock.on("error", error => {
      if (error.code === "EADDRINUSE") process.exit(0);
      throw error;
    });
    await new Promise(done => lock.listen("\\\\.\\pipe\\MsvchShortsWorker", done));
  }
  const token = await credential("device");
  const key = await credential("openai");
  await toolsReady();
  if (!key) throw new Error("openai_key_missing");
  console.log("기기 연결 대기 · " + MODEL);
  for (;;) {
    try {
      const { job } = await request("claim", {}, token);
      if (job) await produce(job, token, key);
    } catch (error) {
      if (error.message === "device_unauthorized") {
        console.error(new Date().toISOString(), "기기 연결 필요");
        process.exit(1);
      }
      console.error(new Date().toISOString(), "서버 연결 대기");
    }
    await wait(20000);
  }
}
