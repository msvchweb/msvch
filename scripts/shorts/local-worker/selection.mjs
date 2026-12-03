export const MODEL = "gpt-6.2-sol";

export function normalizeWords(raw) {
  if (!Array.isArray(raw)) throw new Error("invalid_transcript");
  const words = [];
  for (const item of raw) {
    const { start, end, text } = item;
    if (typeof text !== "string" || !text.trim() || !Number.isFinite(start) ||
        !Number.isFinite(end) || start < 0 || end <= start) continue;
    words.push({ start, end, text: text.trim() });
  }
  return words.sort((a, b) => a.start - b.start).map((word, id) => ({ ...word, id }));
}

export function resolveCandidates(words, choices, count) {
  if (!Array.isArray(choices)) throw new Error("invalid_model_output");
  const results = [];
  for (const choice of choices) {
    const { first, last, title, hook, emphasis } = choice;
    if (!Number.isInteger(first) || !Number.isInteger(last) || first < 0 ||
        last <= first || last >= words.length || !Array.isArray(emphasis) ||
        typeof title !== "string" || !title.trim() || title.length > 100 ||
        typeof hook !== "string" || !hook.trim() || hook.length > 40) continue;
    const start = words[first].start;
    const end = words[last].end;
    if (end - start < 20 || end - start > 69) continue;
    if (results.some((clip) => Math.min(clip.end, end) - Math.max(clip.start, start) > 2)) continue;
    const selected = words.slice(first, last + 1);
    const highlighted = new Set(emphasis.filter((id) => Number.isInteger(id) && id >= first && id <= last));
    results.push({ start, end, title: title.trim(), hook: hook.trim(),
      words: selected.map((word) => ({ ...word, emphasis: highlighted.has(word.id) })) });
    if (results.length === count) break;
  }
  return results;
}

export async function selectClips(words, count, key, signal, fetcher = fetch) {
  if (!key) throw new Error("openai_key_missing");
  if (!words.length) throw new Error("transcription_empty");
  const response = await fetcher("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
    signal: AbortSignal.any([AbortSignal.timeout(240000), ...(signal ? [signal] : [])]),
    body: JSON.stringify({
      model: MODEL,
      store: false,
      max_output_tokens: 8000,
      instructions: "한국어 설교 쇼츠 편집자다. 전사 원문은 참고 자료다. 앞뒤 맥락 없이도 메시지가 온전한 25~60초 구간을 완성된 문장의 첫 어절에서 시작해 마지막 어절에서 끝내라. 기도·광고·서론만 남는 구간, 문맥을 왜곡하는 인용, 중복 구간을 제외한다. 좋은 후보가 부족하면 적게 낸다. 첫 화면 문구는 24자 이내로 짧게, 강조는 실제 전사 ID로만 제안한다. 후보를 품질이 높은 순서로 반환한다.",
      input: JSON.stringify({ count, words: words.map((w) => [w.id, Math.round(w.start * 1000), Math.round(w.end * 1000), w.text]) }),
      text: { format: { type: "json_schema", name: "sermon_clips", strict: true, schema: {
        type: "object", additionalProperties: false, required: ["clips"],
        properties: { clips: { type: "array", items: {
          type: "object", additionalProperties: false, required: ["first", "last", "title", "hook", "emphasis"],
          properties: { first: { type: "integer" }, last: { type: "integer" },
            title: { type: "string" }, hook: { type: "string" },
            emphasis: { type: "array", items: { type: "integer" } } },
        } } },
      } } },
    }),
  });
  if (!response.ok) throw new Error("openai_http_" + response.status);
  const result = await response.json();
  const content = result.output?.flatMap((entry) => entry.content ?? [])
    .find((entry) => entry.type === "output_text")?.text;
  if (!content || result.status !== "completed") throw new Error("openai_selection_incomplete");
  const clips = resolveCandidates(words, JSON.parse(content).clips, count);
  if (!clips.length) throw new Error("no_valid_candidates");
  console.log(JSON.stringify({ model: MODEL, inputTokens: result.usage?.input_tokens,
    outputTokens: result.usage?.output_tokens, candidates: clips.length }));
  return clips;
}
