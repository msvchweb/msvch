import { test } from "vitest";
import assert from "node:assert/strict";
import { normalizeWords, resolveCandidates } from "./selection.mjs";
import { captionPages, composition } from "./composition.mjs";

test("candidate timing comes from real word IDs, filters bad or overlapping candidates", () => {
  const words = normalizeWords(Array.from({ length: 100 }, (_, start) =>
    ({ start, end: start + 0.7, text: "말씀" })));
  const choice = { title: "믿음", hook: "함께 읽는 말씀", emphasis: [32, 900] };
  const clips = resolveCandidates(words, [
    { ...choice, first: 0, last: 6 },
    { ...choice, first: 15, last: 40 },
    { ...choice, first: 19, last: 47 },
    { ...choice, first: 50, last: 77 },
    { ...choice, first: 70, last: 109 },
  ], 5);
  assert.deepEqual(clips.map((c) => [c.start, c.end]), [[15, 40.7], [50, 77.7]]);
  assert.deepEqual(clips[0].words.filter((w) => w.emphasis).map((w) => w.id), [32]);
});

test("captions honor real timestamps, leave pauses, and escape transcript text", () => {
  const words = [{ start: 10.2, end: 10.5, text: "<설교>", emphasis: true },
    { start: 11.5, end: 12.1, text: "믿음" }];
  const pages = captionPages(words, 10, 3);
  assert.equal(pages.length, 2);
  assert.equal(pages[1][0].start, 1.5);
  const html = composition({ words, start: 10, hook: "<시작>" }, 3, true);
  assert.match(html, /&lt;설교&gt;/);
  assert.match(html, /&lt;시작&gt;/);
  assert.doesNotMatch(html, /<설교>/);
});
