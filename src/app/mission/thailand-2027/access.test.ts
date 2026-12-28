// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { config, middleware } from "@/middleware";
import Page from "./page";
import { GET } from "./Thai-MakHam.html/route";

const mock = vi.hoisted(() => ({
  getUser: vi.fn(),
  from: vi.fn(),
  download: vi.fn(),
}));
vi.mock("@supabase/ssr", () => ({
  createServerClient: () => ({ auth: { getUser: mock.getUser } }),
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: mock.getUser },
    from: mock.from,
    storage: { from: () => ({ download: mock.download }) },
  }),
}));
vi.mock("./Guide", () => ({ default: () => null }));

const root = "/mission/thailand-2027";
const reader = root + "/Thai-MakHam.html?page=16";
const origin = "https://www.msvch.org";
const request = (path: string) => new NextRequest(origin + path);

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.invalid");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "test");
  mock.getUser.mockResolvedValue({ data: { user: null } });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

describe("Thailand mission access", () => {
  it.each([root, root + "/", reader, root + "/handbook"])("redirects %s and preserves next", async (path) => {
    expect(unstable_doesMiddlewareMatch({ config, url: path })).toBe(true);
    const response = await middleware(request(path));
    expect(response.status).toBe(307);
    const url = new URL(response.headers.get("location")!);
    expect(url.origin + url.pathname).toBe(origin + "/login");
    expect(url.searchParams.get("next")).toBe(path);
  });

  it("leaves login, callback and other missions outside this gate", () => {
    for (const url of ["/login", "/auth/callback", "/mission/thailand-20270"]) {
      expect(unstable_doesMiddlewareMatch({ config, url })).toBe(false);
    }
  });

  it("rejects an anonymous session even when the page or reader is called directly", async () => {
    mock.getUser.mockResolvedValue({ data: { user: { id: "anon", is_anonymous: true } } });
    expect((await middleware(request(root))).status).toBe(307);
    await expect(Page()).rejects.toThrow("NEXT_REDIRECT");
    await expect(GET(request(reader))).rejects.toThrow("NEXT_REDIRECT");
    expect(mock.from).not.toHaveBeenCalled();
  });

  it("allows a church member without granting access to the team roster", async () => {
    mock.getUser.mockResolvedValue({ data: { user: { id: "member" } } });
    mock.from.mockReturnValue({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null }) }) }) });
    expect((await middleware(request(root))).status).toBe(200);
    const page = await Page();
    expect(page.props.children[1].props.uid).toBe("guest");
    expect(mock.download).not.toHaveBeenCalled();
    const audio = await GET(request(reader));
    expect(audio.headers.get("cache-control")).toContain("no-store");
    expect(await audio.text()).toContain("태국어 듣기");
  });

  it("preserves the registered team view", async () => {
    mock.getUser.mockResolvedValue({ data: { user: { id: "team" } } });
    const member = { name: "test", team_no: 1, leader: false, manager: false };
    mock.from.mockReturnValue({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: member }) }) }) });
    mock.download.mockResolvedValue({ data: new Blob(["{}"]) });
    const page = await Page();
    expect(page.props.children[1].props).toMatchObject({ uid: "team", member });
    expect(mock.download).toHaveBeenCalledWith("mission.json");
  });
});
