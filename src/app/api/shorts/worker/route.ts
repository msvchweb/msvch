import { createHash, randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getR2Config } from "@/lib/r2/client";
import { presignUrl, signRequest } from "@/lib/r2/sign";
import { shortsDb } from "@/lib/shorts/db";
import { ShortsError } from "@/lib/shorts/generation";
import { shortsHttpError } from "@/lib/shorts/http";
import { requireShortsAdmin } from "@/lib/shorts/permissions";
import { IdSchema, VideoIdSchema } from "@/lib/shorts/validation";

const codeSchema = z.string().regex(/^[A-F0-9]{12}$/);
const credentials = z.string().regex(/^[a-f0-9]{64}$/);
const indexSchema = z.number().int().min(0).max(9);
const bytesSchema = z.number().int().positive().max(128 * 1024 * 1024);
const identity = { attemptId: IdSchema, lease: IdSchema };
const clipSchema = z.object({
  index: indexSchema, bytes: bytesSchema, start: z.number().min(0),
  end: z.number().positive(), duration: z.number().min(19.8).max(70),
  title: z.string().trim().min(1).max(100), hook: z.string().trim().min(1).max(40),
  transcript: z.string().trim().min(1).max(12000),
}).refine((v) => v.end - v.start >= 20 && v.end - v.start <= 69 &&
  Math.abs(v.end - v.start - v.duration) < 0.5);
const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("pair"), code: codeSchema }),
  z.object({ action: z.literal("claim") }),
  z.object({ action: z.literal("heartbeat"), ...identity }),
  z.object({ action: z.literal("stage"), ...identity,
    stage: z.enum(["downloading", "transcribing", "selecting", "editing", "uploading"]) }),
  z.object({ action: z.literal("fail"), ...identity, reason: z.string().regex(/^[a-z0-9_]{1,80}$/) }),
  z.object({ action: z.literal("upload"), ...identity, index: indexSchema, bytes: bytesSchema }),
  z.object({ action: z.literal("complete"), ...identity,
    clips: z.array(clipSchema).min(1).max(10).refine((items) => items.every((c, i) => c.index === i)) }),
]);
const digest = (value: string) => createHash("sha256").update(value).digest("hex");

function userMessage(reason: string) {
  if (reason === "youtube_source_unregistered") return "홈페이지 설교 목록에 등록된 YouTube 영상을 선택하세요.";
  if (reason === "youtube_download_failed" || reason === "youtube_download_missing")
    return "YouTube에서 설교 원본을 받지 못했습니다. 교회 PC의 인터넷 연결과 영상의 공개 상태를 확인하세요.";
  if (reason === "openai_http_401" || reason === "openai_http_403") return "교회 PC의 OpenAI API 키와 모델 권한을 확인하세요.";
  if (reason === "openai_http_429") return "OpenAI API 사용 한도 또는 결제 상태를 확인하세요.";
  if (reason === "no_valid_candidates") return "길이와 중복 기준을 통과한 설교 구간이 없습니다.";
  if (reason === "clip_upload_failed") return "완성 파일을 업로드하지 못했습니다. 네트워크 연결을 확인하세요.";
  if (reason === "transcription_empty") return "원본에서 한국어 발화를 인식하지 못했습니다.";
  return "교회 PC 제작 중 오류가 발생했습니다. PC 로그에서 오류 코드를 확인하세요.";
}

export async function GET(request: NextRequest) {
  try {
    const { userId, role } = await requireShortsAdmin(request);
    const { data, error } = await shortsDb().from("shorts_pc_device")
      .select("token_hash,last_seen,routing,pilot_video_id").eq("id", true).single();
    if (error) throw error;
    return NextResponse.json({
      registered: !!data.token_hash, lastSeen: data.last_seen,
      routing: data.routing, pilotVideoId: data.pilot_video_id,
      online: !!data.last_seen && Date.now() - Date.parse(data.last_seen) < 90000,
      canRegister: !!userId && (role === "admin" || role === "master"),
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return shortsHttpError(error); }
}

export async function PUT(request: NextRequest) {
  try {
    const { role } = await requireShortsAdmin(request);
    if (role !== "admin" && role !== "master") throw new ShortsError("기기 관리 권한이 필요합니다.", 403);
    const input = z.discriminatedUnion("action", [
      z.object({ action: z.literal("issue") }),
      z.object({ action: z.literal("revoke") }),
      z.object({ action: z.literal("routing"), mode: z.enum(["legacy", "pilot", "pc"]), videoId: VideoIdSchema.optional() }),
    ]).parse(await request.json());
    const { action } = input;
    if (input.action === "routing" && input.mode === "pilot" && !input.videoId)
      throw new ShortsError("시험용 설교 영상 ID를 입력하세요.", 400);
    const code = randomBytes(6).toString("hex").toUpperCase();
    const patch = input.action === "routing"
      ? { routing: input.mode, pilot_video_id: input.mode === "pilot" ? input.videoId : null }
      : action === "issue"
        ? { code_hash: digest(code), code_until: new Date(Date.now() + 10 * 60000).toISOString() }
        : { code_hash: null, code_until: null, token_hash: null, last_seen: null };
    const { error } = await shortsDb().from("shorts_pc_device").update(patch).eq("id", true);
    if (error) throw error;
    return NextResponse.json(action === "issue" ? { code } : { ok: true },
      { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return shortsHttpError(error); }
}

export async function POST(request: NextRequest) {
  try {
    const input = actionSchema.parse(await request.json());
    const db = shortsDb();
    if (input.action === "pair") {
      const token = randomBytes(32).toString("hex");
      const { data, error } = await db.from("shorts_pc_device")
        .update({ token_hash: digest(token), code_hash: null, code_until: null, last_seen: null })
        .eq("id", true).eq("code_hash", digest(input.code)).gt("code_until", new Date().toISOString())
        .select("id").maybeSingle();
      if (error) throw error;
      if (!data) throw new ShortsError("registration_invalid", 401);
      return NextResponse.json({ token }, { headers: { "Cache-Control": "no-store" } });
    }
    const token = credentials.safeParse(request.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1]);
    if (!token.success) throw new ShortsError("device_unauthorized", 401);
    async function work(action: string, values: Record<string, unknown>) {
      if (!token.success) throw new ShortsError("device_unauthorized", 401);
      const { data, error } = await db.rpc("shorts_pc_work", {
        p_token: digest(token.data), p_action: action, p_data: values,
      });
      if (error) throw error;
      if (data.state === "device_unauthorized") throw new ShortsError(data.state, 401);
      if (data.state === "lease_lost") throw new ShortsError(data.state, 409);
      return data;
    }
    if (input.action === "claim") {
      const result = await work("claim", {});
      if (!result.job) return NextResponse.json({ job: null });
      const registered = await db.from("sermon_videos").select("video_id")
        .eq("video_id", result.job.videoId).maybeSingle();
      if (registered.error) throw registered.error;
      return NextResponse.json({ job: { ...result.job, registeredSource: !!registered.data } });
    }
    if (input.action === "heartbeat" || input.action === "stage" || input.action === "fail") {
      await work(input.action, { ...input, ...(input.action === "fail" ? { message: userMessage(input.reason) } : {}) });
      return NextResponse.json({ ok: true });
    }
    const current = await work(input.action === "upload" ? "upload" : "check_complete", input);
    if (current.state === "done") return NextResponse.json({ ok: true });
    const jobId = IdSchema.parse(current.jobId);
    const cfg = getR2Config();
    const key = (index: number) => "shorts/" + jobId + "/" + input.attemptId + "/" + input.lease + "/clip_" + index + ".mp4";
    const object = (index: number) => new URL(cfg.endpoint + "/" + cfg.bucket + "/" + key(index));
    if (input.action === "upload") {
      const headers = { "content-type": "video/mp4", "content-length": String(input.bytes), "if-none-match": "*" };
      const uploadUrl = await presignUrl({
        credentials: cfg.credentials, method: "PUT", url: object(input.index),
        expiresIn: 300, headers,
      });
      return NextResponse.json({ uploadUrl, headers });
    }
    const cdn = new URL(process.env.NEXT_PUBLIC_CDN_BASE_URL ?? "");
    if (cdn.protocol !== "https:") throw new Error("invalid_cdn");
    const clips = await Promise.all(input.clips.map(async (clip) => {
      const url = object(clip.index);
      const headers = await signRequest({ credentials: cfg.credentials, method: "HEAD", url });
      const response = await fetch(url, { method: "HEAD", headers, cache: "no-store", signal: AbortSignal.timeout(12000) });
      if (!response.ok || Number(response.headers.get("content-length")) !== clip.bytes ||
          response.headers.get("content-type") !== "video/mp4")
        throw new ShortsError("clip_upload_unverified", 409);
      return {
        clip_index: clip.index, start_sec: clip.start, end_sec: clip.end, rendered_duration_sec: clip.duration,
        title: clip.title, hook: clip.hook, transcript: clip.transcript, selection_reason: clip.hook,
        title_yt: clip.title, caption_yt: clip.hook, caption_ig: clip.hook,
        video_url: cdn.href.replace(/\/$/, "") + "/" + key(clip.index),
        media_check: { valid: true, duration: clip.duration, warnings: [], errors: [] },
      };
    }));
    await work("complete", { attemptId: input.attemptId, lease: input.lease, clips });
    return NextResponse.json({ ok: true });
  } catch (error) { return shortsHttpError(error); }
}
