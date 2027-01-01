// @vitest-environment node
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import shared from "./_content/public.json";
import { loadHandbook } from "./content";
import { GET as getAudio } from "./audio/[page]/[voice]/route";
import { GET as getScore } from "./score/[song]/[sheet]/route";
import type { BookPage } from "./types";

const mock = vi.hoisted(() => ({ getUser: vi.fn(), member: vi.fn(), download: vi.fn() }));
const db = {
  auth: { getUser: mock.getUser },
  from: () => ({ select: () => ({ eq: () => ({ maybeSingle: mock.member }) }) }),
  storage: { from: () => ({ download: mock.download }) },
} as unknown as SupabaseClient;
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => db }));

const pages = shared.pages as BookPage[];
const audio = (page: string, voice: string) =>
  getAudio(new Request("https://x.test"), { params: Promise.resolve({ page, voice }) });
const score = (song: string, sheet: string) =>
  getScore(new Request("https://x.test"), { params: Promise.resolve({ song, sheet }) });

beforeEach(() => {
  mock.getUser.mockResolvedValue({ data: { user: { id: "u" } } });
  mock.member.mockResolvedValue({ data: null });
  mock.download.mockResolvedValue({ data: null });
});
afterEach(() => vi.resetAllMocks());

describe("저장소에 들어가는 핸드북 자료", () => {
  it("인쇄본 하단 번호를 순서대로 유지한다", () => {
    expect(pages.map((p) => p.folio)).toEqual([null, null, ...Array.from({ length: 32 }, (_, i) => String(i + 1))]);
    expect(new Set(pages.map((p) => p.slug)).size).toBe(34);
  });

  it("전화번호, 가사, 성경 본문, 팀원 전용 쪽의 내용이 없다", () => {
    expect(JSON.stringify(pages)).not.toMatch(/\+\d{2}[\d\s-]{7,}\d|\b0\d{1,2}-?\d{3,4}-?\d{4}\b/);
    const blocks = pages.flatMap((p) => p.blocks);
    expect(blocks.filter((b) => b.type === "song")).toHaveLength(27);
    expect(blocks.some((b) => b.type === "song" && b.lines.length > 0)).toBe(false);
    expect(blocks.some((b) => b.type === "scripture")).toBe(false);
    expect(pages.filter((p) => p.locked).map((p) => p.slug)).toEqual(["3", "4", "5", "6", "7", "8", "9", "10"]);
    expect(pages.filter((p) => p.locked).every((p) => p.blocks.length === 0)).toBe(true);
  });

  it("음성이 있다고 표시된 모든 표현의 소리가 실제로 있다", () => {
    let clips = 0, phrases = 0;
    for (const block of pages.flatMap((p) => p.blocks)) {
      if (block.type !== "phrases") continue;
      for (const item of block.items) {
        phrases += 1;
        for (const voice of ["male", "female"] as const) {
          if (!item[voice]?.audio) continue;
          const file = join(__dirname, "_content/audio", `${item.id.split("-")[0]}-${voice}.json`);
          expect(existsSync(file)).toBe(true);
          expect(JSON.parse(readFileSync(file, "utf8"))[item.id]?.length).toBeGreaterThan(500);
          clips += 1;
        }
      }
    }
    expect([phrases, clips]).toEqual([149, 294]);
  });
});

describe("핸드북 권한", () => {
  it("팀원이 아니면 비공개 보관함을 읽지 않는다", async () => {
    const view = await loadHandbook(db, "u");
    expect(view.access).toBe("member");
    expect(mock.download).not.toHaveBeenCalled();
    expect(view.pages[9].blocks[0]).toMatchObject({ type: "day", date: "2/14", dow: "일" });
  });

  it("팀원에게는 전체 본문과 등록된 악보를 준다", async () => {
    mock.member.mockResolvedValue({ data: { id: "u" } });
    const full = { version: 1, pages: pages.map((p) => ({ ...p, title: "전체 " + p.title })) };
    mock.download.mockImplementation(async (name: string) => ({
      data: new Blob([JSON.stringify(name === "handbook.json" ? full : { 1: { sheets: 2, key: "G" } })]),
    }));
    const view = await loadHandbook(db, "u");
    expect(view.access).toBe("team");
    expect(view.pages[0].title).toMatch(/^전체/);
    expect(view.scores).toEqual({ 1: { sheets: 2, key: "G" } });
  });

  it.each([null, "깨진 파일", '{"version":1,"pages":[]}'])("팀원용 파일이 %s이면 교인용 화면으로 연다", async (text) => {
    mock.member.mockResolvedValue({ data: { id: "u" } });
    mock.download.mockResolvedValue({ data: text && new Blob([text]) });
    const view = await loadHandbook(db, "u");
    expect(view.access).toBe("team-pending");
    expect(view.pages).toHaveLength(34);
  });

  it("음성은 로그인한 사람에게만, 정해진 쪽만 준다", async () => {
    const ok = await audio("11", "female");
    expect(ok.status).toBe(200);
    expect(ok.headers.get("cache-control")).toContain("private");
    expect((await audio("19", "female")).status).toBe(404);
    expect((await audio("../11", "female")).status).toBe(404);
    expect((await audio("11", "../x")).status).toBe(404);
    mock.getUser.mockResolvedValue({ data: { user: null } });
    expect((await audio("11", "female")).status).toBe(401);
  });

  it("악보는 등록된 팀원에게만 준다", async () => {
    expect((await score("1", "1")).status).toBe(403);
    expect(mock.download).not.toHaveBeenCalled();
    expect((await score("28", "1")).status).toBe(404);
    expect((await score("1", "../../mission.json")).status).toBe(404);
    mock.member.mockResolvedValue({ data: { id: "u" } });
    mock.download.mockResolvedValue({ data: new Blob(["x"]) });
    expect((await score("1", "2")).status).toBe(200);
    expect(mock.download).toHaveBeenCalledWith("scores/01-2.webp");
    mock.getUser.mockResolvedValue({ data: { user: { id: "a", is_anonymous: true } } });
    expect((await score("1", "1")).status).toBe(401);
  });
});
