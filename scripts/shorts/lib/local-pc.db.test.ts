// @vitest-environment node
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { createTestDb } from "./test-db";

it("fences expired church PC leases, keeps legacy claims separate, and records results once", async () => {
  const db = await createTestDb(true);
  try {
    await db.exec(readFileSync("supabase/migrations/20261203133000_shorts_local_pc.sql", "utf8"));
    await db.exec("update shorts_pc_device set token_hash='device' where id");
    const work = async (action: string, payload: object = {}, token = "device") => {
      const result = await db.query<{ result: { state: string; job: { attemptId: string; lease: string } | null } }>(
        "select shorts_pc_work($1,$2,$3::jsonb) result", [token, action, JSON.stringify(payload)],
      );
      return result.rows[0].result;
    };
    const request = { videoId: "mm4mx1i4HzM", videoTitle: "설교", count: 5 };
    const enqueue = () => db.query<{ result: { jobId: string; attemptId: string } }>(
      "select shorts_pc_enqueue($1::jsonb,null) result", [JSON.stringify(request)],
    );
    const first = (await enqueue()).rows[0].result;
    expect((await enqueue()).rows[0].result).toEqual(first);
    expect((await db.query<{ allowed: boolean }>("select shorts_claim_attempt($1,'old',1) allowed", [first.attemptId]))
      .rows[0].allowed).toBe(false);
    expect(await work("claim", {}, "revoked")).toEqual({ state: "device_unauthorized" });
    const a = (await work("claim")).job!;
    expect(a?.attemptId).toBe(first.attemptId);
    expect((await work("claim")).job).toBeNull();
    await work("stage", { ...a, stage: "uploading" });
    await db.query("update shorts_job_attempts set lease_until=now()-interval '1 second' where id=$1", [a.attemptId]);
    const b = (await work("claim")).job!;
    expect(b.lease).not.toBe(a.lease);
    expect((await work("heartbeat", a)).state).toBe("lease_lost");
    const clip = {
      clip_index: 0, start_sec: 15, end_sec: 45, title: "믿음", hook: "믿음",
      transcript: "믿음", video_url: "https://example.com/test.mp4", rendered_duration_sec: 30,
      media_check: { valid: true },
    };
    expect((await work("complete", { ...a, clips: [clip] })).state).toBe("lease_lost");
    expect((await work("complete", { ...b, clips: [clip] })).state).toBe("ok");
    expect((await work("complete", { ...b, clips: [clip] })).state).toBe("done");
    const state = await db.query("select status,review_attempt_id from shorts_jobs where id=$1", [first.jobId]);
    expect(state.rows).toEqual([{ status: "ready_for_review", review_attempt_id: b.attemptId }]);
    const stored = await db.query("select clip_index from shorts_clips where attempt_id=$1", [b.attemptId]);
    expect(stored.rows).toEqual([{ clip_index: 0 }]);
  } finally { await db.close(); }
}, 20000);
