// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { findTeam, teams } from "./teams";
import { POST } from "./[team]/submit/route";
import { GET } from "./[team]/photos/[photo]/route";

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
      limit: async () => ({ data: [] }),
      insert,
      data,
    };
    return builder;
  });
  mocks.service.mockReturnValue({ from: query, storage: { from: upload } });
});

describe("사역 게시판", () => {
  it("시범 팀에만 접근하고 다른 팀의 직접 요청은 서비스 조회 전에 거절한다", async () => {
    expect(teams.filter(([slug]) => findTeam(slug))).toEqual([
      [team, "풍선아트"],
    ]);
    await expect(
      POST(
        new Request("https://example.org", {
          method: "POST",
          headers: { "x-thai-board": "1" },
        }),
        { params: Promise.resolve({ team: "k-pop" }) },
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
