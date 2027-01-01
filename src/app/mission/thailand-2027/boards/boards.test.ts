// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { findTeam, teams } from "./teams";
import { POST } from "./[team]/submit/route";
import { GET } from "./[team]/photos/[photo]/route";
import { GET as recent } from "./[team]/recent/route";

const mocks = vi.hoisted(() => ({ service: vi.fn(), member: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/api", () => ({ createServiceClient: mocks.service }));
vi.mock("../access", () => ({ requireMissionMember: mocks.member }));

const team = "balloon-art";
const params = Promise.resolve({ team });
const id = crypto.randomUUID();
const user = crypto.randomUUID();
const fields = {
  action: "create",
  id,
  title: "제목",
  content: "본문",
  images: [],
};
const insert = vi.fn();
const upload = vi.fn();
const query = vi.fn();

function send(body: object) {
  return POST(
    new Request("https://example.org/submit", {
      method: "POST",
      headers: { "x-thai-board": "1" },
      body: JSON.stringify(body),
    }),
    { params },
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.member.mockResolvedValue({ user: { id: user } });
  insert.mockResolvedValue({ error: null });
  query.mockImplementation((table: string) => {
    const data =
      table === "profiles"
        ? { role: "member" }
        : table === "thai27_names"
          ? { name: "확인된 이름" }
          : null;
    const builder = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      single: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockReturnThis(),
      throwOnError: async () => ({ data }),
      is: vi.fn().mockReturnThis(),
      lte: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue({ data: [] }),
      insert,
      data,
    };
    return builder;
  });
  mocks.service.mockReturnValue({ from: query, storage: { from: upload } });
});

describe("사역 게시판", () => {
  it("선택한 팀의 최근 제목 두 개만 게시판 순서로 조회한다", async () => {
    const response = await recent(new Request("https://example.org/recent"), { params });
    const posts = query.mock.results.at(-1)?.value;
    expect(posts.select).toHaveBeenCalledWith("id,title");
    expect(posts.eq).toHaveBeenCalledWith("board_id", team);
    expect(posts.order.mock.calls).toEqual([
      ["created_at", { ascending: false }],
      ["id", { ascending: false }],
    ]);
    expect(posts.limit).toHaveBeenCalledWith(2);
    expect(await response.json()).toEqual([]);
  });
  it("8개 사역팀에 서로 다른 게시판 주소를 배정한다", () => {
    expect(new Set(teams.map(([slug]) => slug)).size).toBe(8);
    expect(new Set(teams.map(([, label]) => label)).size).toBe(8);
  });
  it.each(teams)("%s 글은 주소의 팀에 저장한다", async (slug, label) => {
    expect(findTeam(slug)?.[1]).toBe(label);
    const response = await POST(
      new Request("https://example.org/submit", {
        method: "POST",
        headers: { "x-thai-board": "1" },
        body: JSON.stringify({ ...fields, board_id: "other" }),
      }),
      { params: Promise.resolve({ team: slug }) },
    );
    expect(response.status).toBe(200);
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ board_id: slug }));
  });
  it("미등록 팀 요청은 서비스 조회 전에 거절한다", async () => {
    await expect(
      POST(
        new Request("https://example.org", {
          method: "POST",
          headers: { "x-thai-board": "1" },
        }),
        { params: Promise.resolve({ team: "unknown-team" }) },
      ),
    ).rejects.toThrow();
    expect(mocks.service).not.toHaveBeenCalled();
  });
  it("작성자가 보낸 이름과 회원 ID를 무시한다", async () => {
    expect(
      (
        await send({
          ...fields,
          author_id: crypto.randomUUID(),
          author_name: "가짜",
        })
      ).status,
    ).toBe(200);
    expect(insert).toHaveBeenCalledWith({
      id,
      title: "제목",
      content: "본문",
      images: [],
      board_id: team,
      author_id: user,
    });
  });
  it("실명 미확인 계정의 글 등록을 막는다", async () => {
    const profile = query("profiles");
    const absent = query("absent");
    query.mockReturnValueOnce(profile).mockReturnValueOnce(absent);
    expect((await send(fields)).status).toBe(403);
    expect(insert).not.toHaveBeenCalled();
  });
  it("일반 회원의 실명 승인과 잘못된 사진을 차단한다", async () => {
    expect(
      (
        await send({
          action: "verify",
          email: "test@example.org",
          name: "이름",
        })
      ).status,
    ).toBe(403);
    for (const images of [["https://example.org/photo"], Array(11).fill(id)]) {
      expect((await send({ ...fields, images })).status).toBe(400);
    }
    expect(insert).not.toHaveBeenCalled();
  });
  it("해당 게시판에서 원글을 찾을 수 없으면 댓글과 사진을 차단한다", async () => {
    expect(
      (
        await send({
          action: "comment",
          post: id,
          id: crypto.randomUUID(),
          content: "내용",
        })
      ).status,
    ).toBe(403);
    const response = await GET(
      new Request("https://example.org/photo?post=" + id),
      { params: Promise.resolve({ team, photo: crypto.randomUUID() }) },
    );
    expect(response.status).toBe(404);
    expect(upload).not.toHaveBeenCalled();
    expect(insert).not.toHaveBeenCalled();
  });
});
