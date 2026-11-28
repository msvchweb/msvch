import { env } from "cloudflare:workers";
import { beforeAll, describe, expect, it } from "vitest";
import migration from "../migrations/0001_showcase.sql?raw";
import { ShowcaseData } from "../src/data";
import { consumeLimit } from "../src/limits";
import type { Env } from "../src/env";
const db = (env as Env).DB;
const data = new ShowcaseData(db);
const visitor = {
  visitorId: "fe708df6-7f0d-4c12-9d92-98ec9f627bcd",
  nickname: "방문자",
  color: "mint" as const,
  expiresAt: Date.now() + 86400000,
};
beforeAll(async () => {
  await db.exec(migration.replace(/\n/g, " "));
});
describe("durable project feedback", () => {
  it("keeps old comments reachable for moderation beyond the first 100", async () => {
    const project = await data.saveProject(null, {
      slug: "pagination",
      boothNumber: 3,
      title: "댓글 페이지",
      authorName: "작가",
      summary: "설명",
      description: "설명",
      appUrl: "https://example.com",
      thumbnailKey: "",
      presentationKey: "",
      presentationUrl: "",
      isPublished: true,
    });
    const ids = Array.from({ length: 101 }, () => crypto.randomUUID());
    await db.batch(
      ids.map((id) =>
        db
          .prepare(
            "INSERT INTO showcase_comments(id, project_id, visitor_id, nickname, body, client_request_id, payload_hash, created_at) VALUES (?,?,?,?,?,?,?,?)",
          )
          .bind(
            id,
            project.id,
            visitor.visitorId,
            "방문자",
            "오래된 응원",
            id,
            "fixture",
            1000,
          ),
      ),
    );
    const first = await data.listAdminComments();
    expect(first.items).toHaveLength(100);
    expect(first.nextCursor).toBeTruthy();
    const second = await data.listAdminComments(first.nextCursor!);
    expect(
      new Set(
        [...first.items, ...second.items]
          .filter((c) => c.projectId === project.id)
          .map((c) => c.id),
      ).size,
    ).toBe(101);
    const old = second.items.find((c) => c.projectId === project.id)!;
    await data.moderateComment(old.id, true);
    expect(
      (await data.listAdminComments(first.nextCursor!)).items.find(
        (c) => c.id === old.id,
      )?.isHidden,
    ).toBe(true);
    await data.moderateComment(old.id, false);
    expect(
      (await data.listAdminComments(first.nextCursor!)).items.find(
        (c) => c.id === old.id,
      )?.isHidden,
    ).toBe(false);
  });
  it("keeps unpublished projects private", async () => {
    const p = await data.saveProject(null, {
      slug: "private",
      boothNumber: 1,
      title: "비공개",
      authorName: "작가",
      summary: "설명",
      description: "설명",
      appUrl: "https://example.com",
      thumbnailKey: "",
      presentationKey: "",
      presentationUrl: "",
      isPublished: false,
    });
    expect(await data.getProject("private")).toBeNull();
    expect(await data.getProject(p.slug, true)).toMatchObject({ id: p.id });
    await expect(
      data.createComment(visitor, "private", {
        clientRequestId: crypto.randomUUID(),
        body: "댓글",
      }),
    ).rejects.toMatchObject({ status: 404 });
  });
  it("stores a retried comment once and rejects conflicting reuse", async () => {
    await data.saveProject(null, {
      slug: "public",
      boothNumber: 2,
      title: "공개",
      authorName: "작가",
      summary: "설명",
      description: "설명",
      appUrl: "https://example.com",
      thumbnailKey: "",
      presentationKey: "",
      presentationUrl: "",
      isPublished: true,
    });
    const input = {
      clientRequestId: crypto.randomUUID(),
      body: "멋진 작품입니다",
    };
    await Promise.all(
      Array.from({ length: 20 }, () =>
        data.createComment(visitor, "public", input),
      ),
    );
    const page = await data.listComments("public");
    expect(page.items).toHaveLength(1);
    expect(page.items[0]).not.toHaveProperty("visitorId");
    await expect(
      data.createComment(visitor, "public", { ...input, body: "다른 내용" }),
    ).rejects.toMatchObject({ status: 409 });
    await data.moderateComment(page.items[0].id, true);
    expect((await data.listComments("public")).items).toHaveLength(0);
  });
  it("sets a desired reaction state without inflating the count", async () => {
    await Promise.all(
      Array.from({ length: 20 }, () =>
        data.setReaction(visitor, "public", "heart", true),
      ),
    );
    expect(await data.getReactions("public", visitor.visitorId)).toMatchObject({
      counts: { heart: 1 },
      selected: ["heart"],
    });
    await data.setReaction(visitor, "public", "heart", false);
    expect(await data.getReactions("public", visitor.visitorId)).toMatchObject({
      counts: { heart: 0 },
      selected: [],
    });
  });
  it("increments rate limits atomically, and distinguishes guests on shared Wi-Fi", async () => {
    const results = await Promise.all(
      Array.from({ length: 10 }, () =>
        consumeLimit(db, "comment", "one-visitor", 100000),
      ),
    );
    expect(results.filter((r) => r.allowed)).toHaveLength(3);
    expect(
      (
        await Promise.all(
          Array.from({ length: 30 }, (_, i) =>
            consumeLimit(db, "comment", `guest-${i}`, 100000),
          ),
        )
      ).every((r) => r.allowed),
    ).toBe(true);
  });
});
