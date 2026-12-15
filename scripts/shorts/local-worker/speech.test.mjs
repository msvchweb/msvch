// @vitest-environment node
import { test } from "vitest";
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { root } from "./media.mjs";
import { timeLimit, transcribe } from "./speech.mjs";

const sample = join(root, "sample-ko.wav");
const valid = JSON.stringify([{ text: "테스트", start: 0, end: 1 }]);

async function fixture(t) {
  const folder = await mkdtemp(join(tmpdir(), "shorts-"));
  t.onTestFinished(() => rm(folder, { recursive: true, force: true }));
  return join(folder, "words.json");
}

test("long sermon gets a longer but bounded deadline", () => {
  assert.ok(timeLimit(4500) > 2400000);
  assert.ok(timeLimit(4500) > timeLimit(600));
  assert.equal(timeLimit(100000), 43200000);
});

test("GPU error retries on CPU once and CPU-only mode skips GPU", async t => {
  const target = await fixture(t);
  const devices = [];
  const run = async (_, args) => {
    devices.push(args.at(-1));
    if (args.at(-1) === "cuda") throw new Error("tool_failed");
    await writeFile(target, valid);
  };
  assert.equal(await transcribe(sample, target, undefined, "auto", run), "cpu");
  assert.equal(await transcribe(sample, target, undefined, "cpu", run), "cpu");
  assert.deepEqual(devices, ["cuda", "cpu", "cpu"]);
});

test("lost lease prevents CPU fallback", async t => {
  const controller = new AbortController();
  let calls = 0;
  await assert.rejects(transcribe(sample, await fixture(t), controller.signal, "auto", async () => {
    calls++;
    controller.abort();
    throw new Error("tool_failed");
  }), /tool_failed/);
  assert.equal(calls, 1);
});

test("empty result fails preflight even if Python exited successfully", async t => {
  const target = await fixture(t);
  await assert.rejects(transcribe(sample, target, undefined, "auto", () => writeFile(target, "[]")),
    /no_korean_speech/);
});
