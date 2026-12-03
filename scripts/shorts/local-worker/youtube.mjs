import { rename, stat } from "node:fs/promises";
import { join } from "node:path";
import { ffmpeg, python, tool } from "./media.mjs";

async function hasVideo(path) {
  const file = await stat(path).catch((error) => {
    if (error.code !== "ENOENT") throw error;
  });
  return file?.isFile() && file.size > 0;
}

export async function downloadYoutube(job, jobDir, attemptDir, signal, run = tool) {
  if (!/^[A-Za-z0-9_-]{11}$/.test(job.videoId ?? "")) throw new Error("invalid_video");
  if (!job.registeredSource) throw new Error("youtube_source_unregistered");

  const target = join(jobDir, "original.mp4");
  if (await hasVideo(target)) return target;

  const download = join(attemptDir, "youtube.mp4");
  try {
    await run(python, ["-m", "yt_dlp", "--ignore-config", "--no-playlist",
      "--no-js-runtimes", "--js-runtimes", "node:" + process.execPath,
      "--remote-components", "ejs:github", "--ffmpeg-location", ffmpeg,
      "-f", "bv*[height<=1080]+ba/b[height<=1080]", "--merge-output-format", "mp4",
      "--remux-video", "mp4", "--fragment-retries", "5", "--retries", "5",
      "-o", join(attemptDir, "youtube.%(ext)s"), "https://www.youtube.com/watch?v=" + job.videoId],
    signal, 1200000);
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new Error("youtube_download_failed", { cause: error });
  }

  if (!(await hasVideo(download))) throw new Error("youtube_download_missing");
  await rename(download, target);
  return target;
}
