import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ShowcaseAdmin } from "./ShowcaseAdmin";
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
it("loads older comments and keeps them visible after moderation", async () => {
  const calls: string[] = [];
  vi.stubGlobal("fetch", async (url: string) => {
    calls.push(url);
    if (url.endsWith("projects")) return Response.json([]);
    if (url.endsWith("settings"))
      return Response.json({ realtimeEnabled: true });
    if (url.endsWith("room"))
      return Response.json({ players: [], recentChat: [], enabled: true });
    if (url.includes("comments?"))
      return Response.json({
        items: [
          {
            id: "older",
            projectId: "p",
            nickname: "관람객",
            body: "오래된 댓글",
            createdAt: 1000,
            isHidden: false,
          },
        ],
        nextCursor: null,
      });
    if (url.endsWith("comments"))
      return Response.json({ items: [], nextCursor: "1000:cursor" });
    return Response.json({ ok: true });
  });
  render(<ShowcaseAdmin />);
  fireEvent.click(
    await screen.findByRole("button", { name: "이전 댓글 더 보기" }),
  );
  const item = (await screen.findByText("오래된 댓글")).parentElement!
    .parentElement!;
  fireEvent.click(within(item).getByRole("button", { name: "숨기기" }));
  expect(
    await within(item).findByRole("button", { name: "복원" }),
  ).toBeVisible();
  expect(calls).toContain("/api/admin/showcase/comments?cursor=1000%3Acursor");
});
