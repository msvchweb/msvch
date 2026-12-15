import { spawn } from "node:child_process";
import { mkdir, copyFile, writeFile, stat } from "node:fs/promises";
import { basename, delimiter, join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { composition } from "./composition.mjs";

export const root = dirname(fileURLToPath(import.meta.url));
const runtime = join(root, "runtime");
export const ffmpeg = process.env.SHORTS_PC_FFMPEG ?? join(runtime, "ffmpeg.exe");
export const ffprobe = process.env.SHORTS_PC_FFPROBE ?? join(runtime, "ffprobe.exe");
export const python = process.env.SHORTS_PC_PYTHON ?? join(runtime, "python", "python.exe");
export const model = process.env.SHORTS_PC_WHISPER ?? join(runtime, "whisper-medium");
const stateFolder = process.env.SHORTS_PC_STATE ?? join(process.env.LOCALAPPDATA ?? root, "MsvchShorts");
const hyperframes = process.env.SHORTS_PC_HYPERFRAMES ?? join(runtime, "hyperframes", "bin", "hyperframes.mjs");
const chrome = process.env.SHORTS_PC_CHROME ?? join(runtime, "chrome", "chrome-headless-shell.exe");
const font = process.env.SHORTS_PC_FONT ?? join(runtime, "font.ttf");
const gsap = process.env.SHORTS_PC_GSAP ?? join(runtime, "gsap.min.js");

export function toolsReady() {
  return Promise.all([ffmpeg, ffprobe, python, join(model, "model.bin"), hyperframes, chrome, font, gsap].map((path) => stat(path)));
}

export function tool(exe, args, signal, timeoutMs = 2400000, onProgress) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new Error("work_stopped"));
    const started = Date.now();
    const report = status => {
      // Never emit arguments, stdout or stderr: credentials can pass through these pipes.
      if (signal) console.error(new Date().toISOString(), basename(exe), status, Date.now() - started, "ms");
    };
    report("start");
    const processEnv = { ...process.env,
      PATH: dirname(ffmpeg) + delimiter + (process.env.PATH ?? ""),
      PRODUCER_HEADLESS_SHELL_PATH: chrome,
      HYPERFRAMES_CONFIG_DIR: process.env.HYPERFRAMES_CONFIG_DIR ?? join(stateFolder, "hyperframes", "config"),
      HYPERFRAMES_CACHE_DIR: process.env.HYPERFRAMES_CACHE_DIR ?? join(stateFolder, "hyperframes", "cache"),
      HYPERFRAMES_NO_TELEMETRY: "1",
      PYTHONDONTWRITEBYTECODE: "1", PYTHONUTF8: "1" };
    const child = spawn(exe, args, { windowsHide: true, env: processEnv,
      cwd: exe === process.execPath ? stateFolder : undefined,
      detached: process.platform !== "win32", stdio: ["ignore", "pipe", "pipe"] });
    let output = "";
    let diagnostic = "";
    let stopped;
    let pending = "";
    child.stdout.on("data", (part) => {
      output = (output + part).slice(-1000000);
      if (!onProgress) return;
      const lines = (pending + part).split(/\r?\n/);
      pending = lines.pop().slice(-100);
      for (const line of lines) {
        if (/^(loaded|progress \d+)$/.test(line)) {
          idle.refresh();
          onProgress(line);
        }
      }
    });
    child.stderr.on("data", (part) => { diagnostic = (diagnostic + part).slice(-4000); });
    const stop = (reason) => {
      if (stopped) return;
      stopped = reason;
      if (!child.pid) return;
      if (process.platform === "win32") {
        const killer = spawn("taskkill.exe", ["/pid", String(child.pid), "/T", "/F"], { windowsHide: true, stdio: "ignore" });
        killer.on("error", () => child.kill("SIGKILL"));
        killer.on("exit", (code) => { if (code !== 0) child.kill("SIGKILL"); });
      } else {
        try { process.kill(-child.pid, "SIGKILL"); } catch { child.kill("SIGKILL"); }
      }
    };
    const abort = () => stop("work_stopped");
    const timer = setTimeout(() => stop("tool_timeout"), timeoutMs);
    const idle = onProgress && setTimeout(() => stop("transcription_stalled"), 15 * 60000);
    signal?.addEventListener("abort", abort, { once: true });
    const cleanup = () => {
      clearTimeout(timer);
      clearTimeout(idle);
      signal?.removeEventListener("abort", abort);
    };
    child.once("error", () => { cleanup(); report("tool_unavailable"); reject(new Error("tool_unavailable")); });
    child.once("close", (code) => {
      cleanup();
      report(stopped ?? (code === 0 ? "done" : "tool_failed"));
      if (stopped || code !== 0) {
        const error = new Error(stopped ?? "tool_failed");
        error.diagnostic = diagnostic;
        reject(error);
      } else resolve(output);
    });
  });
}

export async function probe(file, signal) {
  return JSON.parse(await tool(ffprobe, ["-v", "error", "-show_streams", "-show_format", "-of", "json", file], signal, 30000));
}

export async function renderClip(source, directory, clip, signal, options = {}) {
  await mkdir(directory, { recursive: true });
  const clipSource = join(directory, "source.mp4");
  const duration = Math.ceil((clip.end - clip.start) * 30) / 30;
  const probeSource = await probe(source, signal);
  const v = probeSource.streams.find((s) => s.codec_type === "video");
  if (!v || Number(probeSource.format.duration) < clip.end - 0.15) throw new Error("invalid_source_range");
  // Wide framing protects slides and the speaker on ordinary landscape feeds.
  const wide = options.wide ?? (v.width / v.height > 1.1);
  await tool(ffmpeg, ["-y", "-v", "error", "-ss", String(clip.start), "-i", source,
    "-t", String(duration), "-map", "0:v:0", "-map", "0:a:0",
    "-vf", "scale=1920:1920:force_original_aspect_ratio=decrease:force_divisible_by=2,setsar=1,fps=30",
    "-c:v", "libx264", "-preset", "veryfast", "-pix_fmt", "yuv420p",
    "-af", "loudnorm=I=-16:TP=-1.5:LRA=11", "-c:a", "aac", "-ar", "48000",
    "-movflags", "+faststart", clipSource], signal);
  await Promise.all([copyFile(font, join(directory, "font.ttf")),
    copyFile(gsap, join(directory, "gsap.min.js")),
    writeFile(join(directory, "index.html"), composition(clip, duration, wide), "utf8")]);
  const rendered = resolve(directory, "rendered.mp4");
  await tool(process.execPath, [hyperframes, "render", directory, "--fps", "30",
    "--workers", "1", "--quality", "looks", "--output", rendered], signal);
  const output = resolve(directory, "clip.mp4");
  await tool(ffmpeg, ["-y", "-v", "error", "-i", rendered, "-i", clipSource, "-map", "0:v:0",
    "-map", "1:a:0", "-c:v", "copy", "-c:a", "copy", "-shortest", "-movflags", "+faststart", output], signal);
  const result = await probe(output, signal);
  const video = result.streams.find((stream) => stream.codec_type === "video");
  const audio = result.streams.find((stream) => stream.codec_type === "audio");
  const length = Number(result.format.duration);
  if (video?.codec_name !== "h264" || video.width !== 1080 || video.height !== 1920 ||
      video.avg_frame_rate !== "30/1" || audio?.codec_name !== "aac" ||
      audio.sample_rate !== "48000" || !Number.isFinite(length) || Math.abs(length - duration) > 0.3)
    throw new Error("invalid_render");
  return { output, duration: length, bytes: (await stat(output)).size };
}
