import { ZodError } from "zod";
import type { GuideChatContext } from "../../../shared/showcase/guide";
import { authenticateService } from "./auth";
import { ShowcaseData } from "./data";
import { consumeLimit } from "./limits";
import type { LimitScope } from "./limits";
import type { Env } from "./env";
import type { Actor } from "../../../shared/showcase/protocol";
import { ROOM_ID } from "../../../shared/showcase/protocol";
import {
  CommentInputSchema,
  GuideChatContextSchema,
  GuideChatReplySchema,
  ModerationSchema,
  ProjectInputSchema,
  ReactionInputSchema,
  ReactionKindSchema,
  SettingsSchema,
} from "../../../shared/showcase/schemas";
import { ShowcaseError } from "../../../shared/showcase/errors";
import { readBody, errorResponse } from "../../../shared/showcase/http";
export { ShowcaseRoom } from "./room";
function guest(actor: Actor) {
  if (actor.kind !== "guest")
    throw new ShowcaseError(
      401,
      "SESSION_REQUIRED",
      "닉네임을 정한 뒤 참여해 주세요.",
    );
  return actor;
}
async function limit(env: Env, scope: LimitScope, subject: string) {
  const result = await consumeLimit(env.DB, scope, subject);
  if (!result.allowed)
    throw new ShowcaseError(
      429,
      "RATE_LIMIT",
      "잠시 기다린 뒤 다시 시도해 주세요.",
      result.retryAfter,
    );
}
const json = (value: unknown) =>
  Response.json(value, { headers: { "Cache-Control": "private, no-store" } });
const worker = {
  async fetch(request: Request, env: Env): Promise<Response> {
    try {
      const url = new URL(request.url),
        path = url.pathname,
        method = request.method;
      if (path === "/health" && method === "GET") return json({ ok: true });
      const room = () => env.ROOMS.get(env.ROOMS.idFromName(ROOM_ID));
      if (path === "/room") return room().fetch(request);
      const raw = await readBody(request);
      const actor = await authenticateService(request, raw, env);
      if (path.startsWith("/admin/") && actor.kind !== "admin")
        throw new ShowcaseError(
          403,
          "FORBIDDEN",
          "전시장 관리자 권한이 필요합니다.",
        );
      const data = new ShowcaseData(env.DB);
      const body = () => JSON.parse(raw || "{}");
      if (path === "/session" && method === "POST") {
        if (actor.kind !== "system")
          throw new ShowcaseError(403, "FORBIDDEN", "잘못된 세션 요청입니다.");
        await limit(env, "session", actor.ipHash);
        return json({ ok: true });
      }
      if (path === "/ticket" && method === "POST") {
        const visitor = guest(actor);
        await limit(env, "ticket", visitor.guest.visitorId);
        await limit(env, "ticket-ip", visitor.ipHash);
        const settings = await data.settings();
        if (!settings.realtimeEnabled)
          throw new ShowcaseError(
            409,
            "ROOM_CLOSED",
            "지금은 작품 목록으로 관람해 주세요.",
          );
        return json(settings);
      }
      if (path === "/projects" && method === "GET")
        return json(await data.listProjects());
      if (path === "/guide-context" && method === "POST") {
        const visitor = guest(actor);
        await limit(env, "guide", visitor.guest.visitorId);
        await limit(env, "guide-ip", visitor.ipHash);
        return json(await data.listProjects());
      }
      if (method === "POST" && (path === "/guide-chat-context" || path === "/guide-chat-reply")) {
        if (actor.kind !== "system")
          throw new ShowcaseError(403, "FORBIDDEN", "요청 권한이 없습니다.");
        const input = path === "/guide-chat-context"
          ? GuideChatContextSchema.parse(body())
          : GuideChatReplySchema.parse(body());
        const response = await room().fetch(`https://internal${path}`, {
          method: "POST",
          body: JSON.stringify(input),
        });
        if (!response.ok || !("visitorId" in input)) return response;
        const question = await response.json<GuideChatContext | null>();
        if (!question) return json(null);
        await limit(env, "guide", input.visitorId);
        await limit(env, "guide-ip", actor.ipHash);
        return json({ ...question, projects: await data.listProjects() });
      }
      const match = path.match(
        /^\/projects\/([a-z0-9-]{1,60})(?:\/(comments|reactions)(?:\/([a-z]+))?)?$/,
      );
      if (match) {
        const [, slug, resource, kind] = match;
        if (!resource && method === "GET") {
          const p = await data.getProject(slug);
          if (!p)
            throw new ShowcaseError(
              404,
              "NOT_FOUND",
              "작품을 찾을 수 없습니다.",
            );
          return json(p);
        }
        if (resource === "comments" && !kind) {
          if (method === "GET")
            return json(
              await data.listComments(
                slug,
                url.searchParams.get("cursor") ?? undefined,
              ),
            );
          if (method === "POST") {
            const visitor = guest(actor);
            const input = CommentInputSchema.parse(body());
            await limit(env, "comment", visitor.guest.visitorId);
            return json(await data.createComment(visitor.guest, slug, input));
          }
        }
        if (resource === "reactions") {
          if (method === "GET" && !kind)
            return json(
              await data.getReactions(
                slug,
                actor.kind === "guest" ? actor.guest.visitorId : undefined,
              ),
            );
          if (method === "PUT" && kind) {
            const visitor = guest(actor);
            const parsedKind = ReactionKindSchema.parse(kind);
            const input = ReactionInputSchema.parse(body());
            await limit(env, "reaction", visitor.guest.visitorId);
            return json(
              await data.setReaction(
                visitor.guest,
                slug,
                parsedKind,
                input.active,
              ),
            );
          }
        }
      }
      if (path === "/admin/projects") {
        if (method === "GET") return json(await data.listProjects(true));
        if (method === "POST")
          return json(
            await data.saveProject(null, ProjectInputSchema.parse(body())),
          );
      }
      const projectMatch = path.match(/^\/admin\/projects\/([a-f0-9-]{36})$/);
      if (projectMatch && method === "PATCH")
        return json(
          await data.saveProject(
            projectMatch[1],
            ProjectInputSchema.parse(body()),
          ),
        );
      if (path === "/admin/comments" && method === "GET")
        return json(
          await data.listAdminComments(
            url.searchParams.get("cursor") ?? undefined,
          ),
        );
      if (path === "/admin/room" && method === "GET")
        return room().fetch("https://internal/state");
      if (path === "/admin/settings") {
        if (method === "GET") return json(await data.settings());
        if (method === "PATCH") {
          const input = SettingsSchema.parse(body());
          const result = await data.setEnabled(input.realtimeEnabled);
          const updated = await room().fetch("https://internal/control", {
            method: "POST",
            body: JSON.stringify({
              action: "enabled",
              enabled: input.realtimeEnabled,
            }),
          });
          if (!updated.ok) throw new Error("Room settings sync failed");
          return json(result);
        }
      }
      if (path === "/admin/moderation" && method === "POST") {
        const input = ModerationSchema.parse(body());
        if (
          input.action === "comment.hide" ||
          input.action === "comment.restore"
        ) {
          await data.moderateComment(input.id, input.action === "comment.hide");
          return json({ ok: true });
        }
        return room().fetch("https://internal/control", {
          method: "POST",
          body: JSON.stringify(input),
        });
      }
      throw new ShowcaseError(404, "NOT_FOUND", "요청을 찾을 수 없습니다.");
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
  },
  async scheduled(_event: ScheduledController, env: Env) {
    await env.DB.prepare("DELETE FROM showcase_rate_limits WHERE expires_at<=?")
      .bind(Date.now())
      .run();
  },
};
export default worker;
