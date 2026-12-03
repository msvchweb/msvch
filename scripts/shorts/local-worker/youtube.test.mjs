// @vitest-environment node
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it, vi } from "vitest";
import { downloadYoutube } from "./youtube.mjs";

const job = { videoId: "mm4mx1i4HzM", registeredSource: true };

it("downloads the registered YouTube sermon without a locally supplied MP4", async () => {
  const folder = await mkdtemp(join(tmpdir(), "msvch-youtube-"));
  try {
    const attempt = join(folder, "attempt");
    await mkdir(attempt);
    const run = vi.fn(async () => { await writeFile(join(attempt, "youtube.mp4"), "downloaded"); });
    const source = await downloadYoutube(job, folder, attempt, undefined, run);
    expect(await readFile(source, "utf8")).toBe("downloaded");
    const args = run.mock.calls[0][1];
    expect(args).toEqual(expect.arrayContaining([
      "--no-playlist", "node:" + process.execPath, "ejs:github", "https://www.youtube.com/watch?v=" + job.videoId,
    ]));
    expect(await downloadYoutube(job, folder, attempt, undefined, run)).toBe(source);
    expect(run).toHaveBeenCalledTimes(1);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});

it("rejects invalid or unregistered sources before contacting YouTube", async () => {
  const run = vi.fn();
  await expect(downloadYoutube({ ...job, videoId: "https://example.com" }, "", "", undefined, run))
    .rejects.toThrow("invalid_video");
  await expect(downloadYoutube({ ...job, registeredSource: false }, "", "", undefined, run))
    .rejects.toThrow("youtube_source_unregistered");
  expect(run).not.toHaveBeenCalled();
});
