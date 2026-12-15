import { mkdir } from "node:fs/promises";
import { appendFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { ffmpeg, python, root, tool, toolsReady, renderClip } from "./media.mjs";
import { transcribe } from "./speech.mjs";

if (process.argv[4]) {
  console.error = (...parts) => appendFileSync(process.argv[4], parts.join(" ") + "\n");
}

async function checkLocal() {
  const folder = resolve(process.argv[2]);
  await mkdir(folder, { recursive: true });
  await toolsReady();
  console.error("yt-dlp");
  await tool(python, ["-m", "yt_dlp", "--version"], undefined, 15000);
  const source = join(folder, "source.mp4");
  await tool(ffmpeg, ["-y", "-v", "error", "-f", "lavfi", "-i", "testsrc2=size=640x360:rate=30",
    "-f", "lavfi", "-i", "sine=frequency=440:sample_rate=48000", "-t", "3",
    "-c:v", "libx264", "-c:a", "aac", source]);
  const device = await transcribe(join(root, "sample-ko.wav"), join(folder, "transcript.json"),
    undefined, process.argv[3]);
  console.error("render");
  await renderClip(source, join(folder, "render"), { start: 0, end: 2.5, hook: "쇼츠 점검",
    words: [{ start: 0.1, end: 0.6, text: "한글", emphasis: true }, { start: 0.61, end: 1, text: "자막" }] }, undefined);
  console.error("render complete", device);
  console.log(device);
}

try {
  if (process.argv[2] === "--api") {
    const key = await tool("powershell.exe", ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "RemoteSigned", "-File",
      join(root, "credential.ps1"), "-State", process.env.SHORTS_PC_STATE, "-Name", "openai"], undefined, 15000);
    const response = await fetch("https://api.openai.com/v1/models/gpt-6.2-sol", {
      headers: { Authorization: "Bearer " + key.trim() }, signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) throw new Error("openai_check_" + response.status);
  } else await checkLocal();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
