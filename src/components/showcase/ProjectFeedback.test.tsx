import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ProjectFeedback } from "./ProjectFeedback";
import { GuestProvider } from "./GuestNameForm";
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
it("preserves new text typed while the previous comment is saving", async () => {
  let complete: ((value: Response) => void) | undefined;
  vi.stubGlobal("fetch", async (url: string, options?: RequestInit) => {
    if (url.endsWith("/session"))
      return Response.json({ nickname: "관람객", color: "mint" });
    if (options?.method === "POST")
      return new Promise<Response>((resolve) => {
        complete = resolve;
      });
    if (url.includes("reactions"))
      return Response.json({
        counts: { applause: 0, heart: 0, idea: 0, rocket: 0 },
        selected: [],
      });
    return Response.json({ items: [], nextCursor: null });
  });
  render(
    <GuestProvider>
      <ProjectFeedback slug="sample" />
    </GuestProvider>,
  );
  const input = await screen.findByLabelText("작품에 남길 댓글");
  fireEvent.change(input, { target: { value: "첫 응원" } });
  fireEvent.click(screen.getByRole("button", { name: "댓글 남기기" }));
  fireEvent.change(input, { target: { value: "추가로 쓰는 응원" } });
  await act(async () =>
    complete!(
      Response.json({
        id: "saved",
        nickname: "관람객",
        body: "첫 응원",
        createdAt: 1700000000000,
      }),
    ),
  );
  expect(input).toHaveValue("추가로 쓰는 응원");
});
it("persists the final reaction choice when the first write succeeds but its response is lost", async () => {
  let serverActive = false;
  const writes: boolean[] = [];
  let loseResponse: ((reason: Error) => void) | undefined;
  vi.stubGlobal("fetch", async (url: string, options?: RequestInit) => {
    if (url.endsWith("/session"))
      return Response.json({ nickname: "관람객", color: "mint" });
    if (options?.method === "PUT") {
      serverActive = JSON.parse(String(options.body)).active;
      writes.push(serverActive);
      if (writes.length === 1)
        return new Promise<Response>((_resolve, reject) => {
          loseResponse = reject;
        });
    }
    if (url.includes("reactions"))
      return Response.json({
        counts: {
          applause: 0,
          heart: Number(serverActive),
          idea: 0,
          rocket: 0,
        },
        selected: serverActive ? ["heart"] : [],
      });
    return Response.json({ items: [], nextCursor: null });
  });
  render(
    <GuestProvider>
      <ProjectFeedback slug="sample" />
    </GuestProvider>,
  );
  await screen.findByLabelText("작품에 남길 댓글");
  const button = screen.getByRole("button", { name: /하트/ });
  await waitFor(() => expect(button).toBeEnabled());
  fireEvent.click(button);
  fireEvent.click(button);
  loseResponse!(new Error("Lost response after persistence"));
  await waitFor(() => expect(writes).toEqual([true, false]));
  expect(serverActive).toBe(false);
  expect(button).toHaveAttribute("aria-pressed", "false");
});
it("reuses the comment request ID after a lost response and clears the draft only on success", async () => {
  const ids: string[] = [];
  vi.stubGlobal("fetch", async (url: string, options?: RequestInit) => {
    if (url.endsWith("/session"))
      return Response.json({ nickname: "관람객", color: "mint" });
    if (options?.method === "POST") {
      const input = JSON.parse(String(options.body));
      ids.push(input.clientRequestId);
      if (ids.length === 1) throw new Error("Lost response");
      return Response.json({
        id: "saved",
        nickname: "관람객",
        body: input.body,
        createdAt: 1700000000000,
      });
    }
    if (url.includes("reactions"))
      return Response.json({
        counts: { applause: 0, heart: 0, idea: 0, rocket: 0 },
        selected: [],
      });
    return Response.json({ items: [], nextCursor: null });
  });
  render(
    <GuestProvider>
      <ProjectFeedback slug="sample" />
    </GuestProvider>,
  );
  const input = await screen.findByLabelText("작품에 남길 댓글");
  fireEvent.change(input, { target: { value: "응원합니다" } });
  fireEvent.click(screen.getByRole("button", { name: "댓글 남기기" }));
  await screen.findByRole("alert");
  expect(input).toHaveValue("응원합니다");
  fireEvent.click(screen.getByRole("button", { name: "댓글 남기기" }));
  await waitFor(() => expect(input).toHaveValue(""));
  expect(ids).toHaveLength(2);
  expect(ids[0]).toBe(ids[1]);
});
it("serializes rapid reaction changes so the last choice wins", async () => {
  const writes: boolean[] = [];
  let release: ((value: Response) => void) | undefined;
  vi.stubGlobal("fetch", async (url: string, options?: RequestInit) => {
    if (url.endsWith("/session"))
      return Response.json({ nickname: "관람객", color: "mint" });
    if (options?.method === "PUT") {
      const active = JSON.parse(String(options.body)).active;
      writes.push(active);
      if (writes.length === 1)
        return new Promise<Response>((resolve) => {
          release = resolve;
        });
      return Response.json({
        counts: { applause: 0, heart: 0, idea: 0, rocket: 0 },
        selected: [],
      });
    }
    if (url.includes("reactions"))
      return Response.json({
        counts: { applause: 0, heart: 0, idea: 0, rocket: 0 },
        selected: [],
      });
    return Response.json({ items: [], nextCursor: null });
  });
  render(
    <GuestProvider>
      <ProjectFeedback slug="sample" />
    </GuestProvider>,
  );
  await screen.findByLabelText("작품에 남길 댓글");
  const button = screen.getByRole("button", { name: /하트/ });
  await waitFor(() => expect(button).toBeEnabled());
  fireEvent.click(button);
  fireEvent.click(button);
  release!(
    Response.json({
      counts: { applause: 0, heart: 1, idea: 0, rocket: 0 },
      selected: ["heart"],
    }),
  );
  await waitFor(() => expect(writes).toEqual([true, false]));
  await waitFor(() => expect(button).toHaveAttribute("aria-pressed", "false"));
});
