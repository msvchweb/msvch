import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";
import { getClientIp } from "@/lib/rate-limit";
import type { GuideChatContext } from "../../../shared/showcase/guide";
import type { Actor, ProjectDetail } from "../../../shared/showcase/protocol";
import { hash } from "../../../shared/showcase/crypto";
import { errorResponse, readBody } from "../../../shared/showcase/http";
import { ShowcaseError } from "../../../shared/showcase/errors";
import {
  GuideChatInputSchema,
  GuestInputSchema,
  ProjectInputSchema,
} from "../../../shared/showcase/schemas";
import { callShowcaseWorker, roomUrl } from "./worker-client";
import {
  createGuestCookie,
  GUEST_COOKIE,
  GUEST_MAX_AGE,
  issueRoomTicket,
  verifyGuestCookie,
} from "./session";
import { requireShowcaseAdmin } from "./admin";
import { verifyShowcaseAsset } from "./assets";
import { answerGuideQuestion, GuideInputSchema } from "./guide";
function sameOrigin(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (!origin || origin !== request.nextUrl.origin)
    throw new ShowcaseError(403, "ORIGIN", "이 페이지에서 다시 시도해 주세요.");
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    throw new ShowcaseError(415, "CONTENT_TYPE", "JSON 요청이 필요합니다.");
}
export async function handleShowcaseApi(
  request: NextRequest,
  segments: string[],
  admin = false,
): Promise<Response> {
  try {
    if (request.method !== "GET") sameOrigin(request);
    const path = `/${segments.map(encodeURIComponent).join("/")}`;
    if (!/^\/[A-Za-z0-9/-]+$/.test(path))
      throw new ShowcaseError(404, "NOT_FOUND", "요청을 찾을 수 없습니다.");
    const raw = request.method === "GET" ? "" : await readBody(request);
    let body: unknown = raw ? JSON.parse(raw) : undefined;
    const previous = await verifyGuestCookie(
      request.cookies.get(GUEST_COOKIE)?.value ?? "",
    );
    const ipHash = await hash(
      `${process.env.SHOWCASE_SERVICE_SECRET ?? ""}:${getClientIp(request)}`,
    );
    let actor: Actor = previous
      ? { kind: "guest", guest: previous, ipHash }
      : { kind: "public" };
    if (admin) {
      const user = await requireShowcaseAdmin(request);
      actor = { kind: "admin", userId: user.userId };
      if (
        (path === "/projects" && request.method === "POST") ||
        (path.startsWith("/projects/") && request.method === "PATCH")
      ) {
        const input = ProjectInputSchema.parse(body);
        if (input.thumbnailKey)
          await verifyShowcaseAsset(input.thumbnailKey, "image");
        if (input.presentationKey)
          await verifyShowcaseAsset(input.presentationKey, "pdf");
        body = input;
      }
    } else if (path === "/session") {
      if (request.method === "GET")
        return NextResponse.json(
          previous
            ? { nickname: previous.nickname, color: previous.color }
            : null,
          { headers: { "Cache-Control": "private, no-store" } },
        );
      if (request.method !== "POST")
        throw new ShowcaseError(405, "METHOD", "지원하지 않는 요청입니다.");
      const input = GuestInputSchema.parse(body);
      await callShowcaseWorker({
        method: "POST",
        path: "/session",
        actor: { kind: "system", ipHash },
      });
      const cookie = await createGuestCookie(input, previous ?? undefined);
      const response = NextResponse.json(input, {
        headers: { "Cache-Control": "private, no-store" },
      });
      response.cookies.set(GUEST_COOKIE, cookie, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: GUEST_MAX_AGE,
      });
      return response;
    } else if (path === "/guide" || path === "/guide-chat") {
      if (request.method !== "POST")
        throw new ShowcaseError(405, "METHOD", "지원하지 않는 요청입니다.");
      if (actor.kind !== "guest")
        throw new ShowcaseError(401, "SESSION_REQUIRED", "전시장에 입장한 뒤 안내원에게 물어봐 주세요.");
      if (path === "/guide-chat") {
        const input = GuideChatInputSchema.parse(body);
        const system: Actor = { kind: "system", ipHash };
        const context = await callShowcaseWorker<GuideChatContext & {
          projects: ProjectDetail[];
        } | null>({
          method: "POST",
          path: "/guide-chat-context",
          body: { ...input, visitorId: actor.guest.visitorId },
          actor: system,
        });
        if (context) {
          const answer = await answerGuideQuestion(
            { question: context.question, history: [] },
            context.projects,
            request.signal,
            context.guideId,
          );
          await callShowcaseWorker({
            method: "POST",
            path: "/guide-chat-reply",
            body: { questionId: context.questionId, answer },
            actor: system,
          });
        }
        return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "private, no-store" } });
      }
      const input = GuideInputSchema.parse(body);
      const projects = await callShowcaseWorker<ProjectDetail[]>({
        method: "POST", path: "/guide-context", actor,
      });
      const answer = await answerGuideQuestion(input, projects, request.signal);
      return NextResponse.json({ answer }, { headers: { "Cache-Control": "private, no-store" } });
    } else if (path === "/ticket" && request.method === "POST") {
      if (!previous)
        throw new ShowcaseError(
          401,
          "SESSION_REQUIRED",
          "닉네임을 정한 뒤 입장해 주세요.",
        );
      await callShowcaseWorker({ method: "POST", path: "/ticket", actor });
      return NextResponse.json(
        { ticket: await issueRoomTicket(previous), url: roomUrl() },
        { headers: { "Cache-Control": "private, no-store" } },
      );
    }
    const result = await callShowcaseWorker({
      method: request.method,
      path: `${admin ? "/admin" : ""}${path}${request.nextUrl.search}`,
      body,
      actor,
    });
    return NextResponse.json(result, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    return errorResponse(
      error instanceof ZodError || error instanceof SyntaxError
        ? new ShowcaseError(
            400,
            "INVALID_INPUT",
            "입력한 내용을 확인해 주세요.",
          )
        : error,
    );
  }
}
