import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { callGeminiSingleModel, GeminiHttpError } from "@/lib/gemini";
import { ShowcaseError } from "../../../shared/showcase/errors";
import { handleShowcaseApi } from "./api";
import { createGuestCookie, GUEST_COOKIE } from "./session";
import { callShowcaseWorker } from "./worker-client";

vi.mock("@/lib/gemini", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/gemini")>()),
  callGeminiSingleModel: vi.fn(),
}));
vi.mock("./worker-client", () => ({ callShowcaseWorker: vi.fn() }));

const origin = "https://example.com";
const published = {
  boothNumber: 1,
  slug: "sample-card",
  title: "샘플 디지털 명함",
  authorName: "이양재 목사",
  summary: "연락처 저장을 돕는 명함입니다.",
  appUrl: "https://example.org",
  isPublished: true,
};

beforeEach(() => {
  vi.stubEnv("SHOWCASE_SESSION_SECRET", "guide-test-session-secret-for-signing");
  vi.mocked(callShowcaseWorker).mockResolvedValue([
    published,
    { ...published, boothNumber: 2, slug: "test-ai-level-comics-lesson-2", title: "테스트 강의", appUrl: "https://ai-level-comics.nursechatdev.chatgpt.site/#lesson-2" },
  ]);
  vi.mocked(callGeminiSingleModel).mockResolvedValue("1번 부스에서 샘플 디지털 명함을 보실 수 있어요.");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

async function ask({ guest = true, requestOrigin = origin, question = "명함은 어디에 있나요?", clientMessageId = "" } = {}) {
  const cookie = guest ? await createGuestCookie({ nickname: "테스트 방문객", color: "mint" }) : "";
  const route = clientMessageId ? "guide-chat" : "guide";
  const request = new NextRequest(`${origin}/api/showcase/${route}`, {
    method: "POST",
    headers: { origin: requestOrigin, "Content-Type": "application/json", cookie: `${GUEST_COOKIE}=${cookie}` },
    body: JSON.stringify(clientMessageId ? { clientMessageId } : { question, history: [] }),
  });
  return handleShowcaseApi(request, [route]);
}

it("answers from the current public exhibition after checking the guest limit", async () => {
  const response = await ask();
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ answer: "1번 부스에서 샘플 디지털 명함을 보실 수 있어요." });
  expect(callShowcaseWorker).toHaveBeenCalledWith(expect.objectContaining({ method: "POST", path: "/guide-context", actor: expect.objectContaining({ kind: "guest" }) }));
  const input = vi.mocked(callGeminiSingleModel).mock.calls[0][0];
  expect(input.systemInstruction).toContain("명비AI");
  expect(input.systemInstruction).toContain("샘플 디지털 명함");
  expect(input.systemInstruction).toContain("천현경 자매");
  expect(input.systemInstruction).not.toContain("테스트 강의");
  expect(JSON.stringify(input.parts)).toContain("명함은 어디에 있나요?");
  expect(JSON.stringify(input)).not.toContain("테스트 방문객");
});

it("answers the stored chat question and publishes the reply through a signed worker request", async () => {
  const questionId = crypto.randomUUID();
  const clientMessageId = crypto.randomUUID();
  vi.mocked(callShowcaseWorker).mockResolvedValueOnce({
    questionId,
    question: "채팅에 남은 질문",
    projects: [published],
  });
  expect((await ask({ clientMessageId })).status).toBe(200);
  expect(callShowcaseWorker).toHaveBeenNthCalledWith(1, expect.objectContaining({
    path: "/guide-chat-context",
    actor: expect.objectContaining({ kind: "system" }),
    body: { clientMessageId, visitorId: expect.any(String) },
  }));
  expect(vi.mocked(callGeminiSingleModel).mock.calls[0][0].parts).toEqual([
    { text: JSON.stringify({ question: "채팅에 남은 질문", history: [] }) },
  ]);
  expect(callShowcaseWorker).toHaveBeenNthCalledWith(2, expect.objectContaining({
    path: "/guide-chat-reply",
    actor: expect.objectContaining({ kind: "system" }),
    body: { questionId, answer: "1번 부스에서 샘플 디지털 명함을 보실 수 있어요." },
  }));
});

it("does not generate another reply for an already claimed chat question", async () => {
  vi.mocked(callShowcaseWorker).mockResolvedValueOnce(null);
  expect((await ask({ clientMessageId: crypto.randomUUID() })).status).toBe(200);
  expect(callGeminiSingleModel).not.toHaveBeenCalled();
  expect(callShowcaseWorker).toHaveBeenCalledTimes(1);
});

it("uses the pastor's public greeting only for a verified pastor mention", async () => {
  const questionId = crypto.randomUUID();
  const question = "올해 교회 표어가 궁금해요.";
  vi.mocked(callShowcaseWorker).mockResolvedValueOnce({
    guideId: "showcase-pastor", questionId, question, projects: [published],
  });
  const answer = "올해 표어는 ‘복음의 열매’입니다.";
  vi.mocked(callGeminiSingleModel).mockResolvedValueOnce(answer);
  expect((await ask({ clientMessageId: crypto.randomUUID() })).status).toBe(200);
  const input = vi.mocked(callGeminiSingleModel).mock.calls[0][0];
  expect(input.systemInstruction).toContain("이양재 목사 AI");
  expect(input.systemInstruction).toContain("복음의 열매");
  expect(input.systemInstruction).toContain("샘플 디지털 명함");
  expect(input.systemInstruction).toContain("전체 공개");
  expect(input.parts).toEqual([{ text: JSON.stringify({ question, history: [] }) }]);
  expect(callShowcaseWorker).toHaveBeenLastCalledWith(expect.objectContaining({
    path: "/guide-chat-reply", body: { questionId, answer },
  }));
});

it("rejects missing guests, other origins, and long questions before calling Gemini", async () => {
  expect((await ask({ guest: false })).status).toBe(401);
  expect((await ask({ requestOrigin: "https://other.example" })).status).toBe(403);
  expect((await ask({ question: "가".repeat(241) })).status).toBe(400);
  expect(callShowcaseWorker).not.toHaveBeenCalled();
  expect(callGeminiSingleModel).not.toHaveBeenCalled();
});

it("passes through quota errors and hides provider details when Gemini fails", async () => {
  vi.mocked(callShowcaseWorker).mockRejectedValueOnce(new ShowcaseError(429, "RATE_LIMIT", "잠시 기다려 주세요.", 30));
  const limited = await ask();
  expect(limited.status).toBe(429);
  expect(limited.headers.get("Retry-After")).toBe("30");
  expect(callGeminiSingleModel).not.toHaveBeenCalled();

  vi.mocked(callGeminiSingleModel).mockRejectedValueOnce(new Error("private provider diagnostics"));
  const unavailable = await ask();
  expect(unavailable.status).toBe(503);
  expect(await unavailable.text()).not.toContain("private provider diagnostics");
});

it("recovers from one transient provider response within the original request budget", async () => {
  vi.mocked(callGeminiSingleModel).mockRejectedValueOnce(new GeminiHttpError(503, "busy"));
  const response = await ask();
  expect(response.status).toBe(200);
  expect(callGeminiSingleModel).toHaveBeenCalledTimes(2);
  const [first, retry] = vi.mocked(callGeminiSingleModel).mock.calls.map(([options]) => options);
  expect(retry.timeoutMs).toBeLessThanOrEqual(first.timeoutMs);
});
