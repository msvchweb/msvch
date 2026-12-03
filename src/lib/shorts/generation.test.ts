// @vitest-environment node
import { expect, it, vi } from "vitest";
import { createGeneration, assertLegacyRunnerIdle } from "./generation";
import { hasShortsAccess } from "./permissions";
const input = { videoId: "abcdefghijk", videoTitle: "설교", count: 5 as const };
function deps(token = "token") {
  return {
    token,
    fetch: vi.fn().mockResolvedValue(new Response(null, { status: 204 })),
    db: {
      rpc: vi.fn().mockImplementation(async (name: string) => ({
        data:
          name === "shorts_create_generation" || name === "shorts_pc_enqueue"
            ? { jobId: "job", attemptId: "attempt", status: "pending" }
            : true,
        error: null,
      })),
    },
  };
}
it("rejects malformed input before creating or dispatching anything", async () => {
  const d = deps();
  await expect(
    createGeneration({ ...input, videoId: "abc; rm" }, d),
  ).rejects.toThrow();
  expect(d.db.rpc).not.toHaveBeenCalled();
  expect(d.fetch).not.toHaveBeenCalled();
  expect(hasShortsAccess("member")).toBe(false);
  expect(hasShortsAccess("staff")).toBe(true);
  expect(hasShortsAccess("admin")).toBe(true);
});
it("queues a church PC request without dispatching a GitHub workflow", async () => {
  const d = { ...deps(), churchPc: true };
  expect(await createGeneration(input, d)).toMatchObject({ attemptId: "attempt" });
  expect(d.db.rpc).toHaveBeenCalledWith("shorts_pc_enqueue", { p_request: input, p_job: null });
  expect(d.fetch).not.toHaveBeenCalled();
});
it("records missing configuration and definite dispatch failures on that attempt", async () => {
  for (const d of [deps(""), deps()]) {
    d.fetch.mockResolvedValue(new Response(null, { status: 403 }));
    await expect(createGeneration(input, d)).rejects.toThrow();
    expect(d.db.rpc.mock.calls.at(-1)).toEqual([
      "shorts_fail_attempt",
      expect.objectContaining({ p_attempt: "attempt" }),
    ]);
  }
});
it("does not retry or fail an ambiguous dispatch that may have been accepted", async () => {
  const d = deps();
  d.fetch.mockRejectedValue(new Error("response lost"));
  expect(await createGeneration(input, d)).toMatchObject({
    attemptId: "attempt",
    status: "pending",
  });
  expect(d.db.rpc).toHaveBeenCalledTimes(1);
  expect(d.fetch).toHaveBeenCalledTimes(1);
});
it("refuses a legacy restart until existing GitHub runs can be confirmed idle", async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValue(
      Response.json({ workflow_runs: [{ status: "in_progress" }] }),
    );
  await expect(assertLegacyRunnerIdle("token", fetcher)).rejects.toThrow();
  fetcher.mockImplementation(async () => Response.json({ workflow_runs: [] }));
  await expect(
    assertLegacyRunnerIdle("token", fetcher),
  ).resolves.toBeUndefined();
  fetcher.mockResolvedValue(new Response(null, { status: 403 }));
  await expect(assertLegacyRunnerIdle("token", fetcher)).rejects.toThrow();
});
