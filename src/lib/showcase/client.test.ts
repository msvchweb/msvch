// @vitest-environment node
import { afterEach, expect, it, vi } from "vitest";
import { showcaseRequest } from "./client";
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
it("releases a stalled request so visitors can retry instead of waiting forever", async () => {
  vi.useFakeTimers();
  let aborted = false;
  vi.stubGlobal(
    "fetch",
    (_url: string, init: RequestInit) =>
      new Promise((_resolve, reject) => {
        init.signal?.addEventListener("abort", () => {
          aborted = true;
          reject(init.signal?.reason);
        });
      }),
  );
  const request = showcaseRequest("/api/showcase/ticket").catch(
    () => "timed out",
  );
  await vi.advanceTimersByTimeAsync(15000);
  expect(aborted).toBe(true);
  expect(await request).toBe("timed out");
});
