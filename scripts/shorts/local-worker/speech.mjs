import { readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { tool, python, root, model } from "./media.mjs";

export function timeLimit(seconds) {
  // Budget two seconds per second of audio plus ten minutes for startup.
  return Math.min(12 * 3600000, 600000 + Math.ceil(seconds * 2000));
}

export async function transcribe(audio, target, signal, mode = "auto", run = tool) {
  const seconds = Math.ceil((await stat(audio)).size / 32000);
  const started = Date.now();
  const log = message => console.error(new Date().toISOString(), "transcribe", message,
    Math.round((Date.now() - started) / 1000) + "s");
  for (const device of mode === "cpu" ? ["cpu"] : ["cuda", "cpu"]) {
    if (signal?.aborted) throw new Error("work_stopped");
    log(device + " starting");
    try {
      await run(python, ["-B", join(root, "transcribe.py"), audio, target, model, device], signal,
        timeLimit(seconds), line => log(device + " " + line + " / " + seconds));
      const words = JSON.parse(await readFile(target, "utf8"));
      if (!words.some(w => /[가-힣]/.test(w.text) && w.start >= 0 && w.end > w.start && w.end <= seconds + 1))
        throw new Error("no_korean_speech");
      log(device + " complete");
      return device;
    } catch (error) {
      if (device === "cpu" || signal?.aborted || !["tool_failed", "no_korean_speech"].includes(error.message))
        throw error;
      const detail = error.diagnostic ?? "";
      log(/out of memory/i.test(detail) ? "cuda_memory_error" :
        /cublas|cudnn/i.test(detail) ? "cuda_library_error" : "cuda_failed");
    }
  }
}
