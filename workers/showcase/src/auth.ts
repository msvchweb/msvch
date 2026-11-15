import {
  ActorSchema,
  GuestSessionSchema,
} from "../../../shared/showcase/schemas";
import { ROOM_ID } from "../../../shared/showcase/protocol";
import { hash, verifyToken } from "../../../shared/showcase/crypto";
import { ShowcaseError } from "../../../shared/showcase/errors";
import type { Actor, GuestSession } from "../../../shared/showcase/protocol";
import type { Env } from "./env";
export async function authenticateService(
  request: Request,
  body: string,
  env: Env,
): Promise<Actor> {
  const token =
    request.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  const claim = await verifyToken(
    token,
    env.SHOWCASE_SERVICE_SECRET,
    "service",
  );
  const url = new URL(request.url);
  if (
    !claim ||
    Number(claim.exp) > Date.now() + 65000 ||
    claim.method !== request.method ||
    claim.path !== url.pathname + url.search ||
    claim.bodyHash !== (await hash(body))
  )
    throw new ShowcaseError(
      401,
      "UNAUTHORIZED",
      "유효한 서버 요청이 아닙니다.",
    );
  const actor = ActorSchema.safeParse(claim.actor);
  if (
    !actor.success ||
    (actor.data.kind === "guest" && actor.data.guest.expiresAt <= Date.now())
  )
    throw new ShowcaseError(401, "UNAUTHORIZED", "세션이 만료되었습니다.");
  return actor.data;
}
export async function authenticateRoom(
  request: Request,
  env: Env,
): Promise<GuestSession> {
  const origin = request.headers.get("Origin");
  if (
    !origin ||
    !env.ALLOWED_ORIGINS.split(",")
      .map((s) => s.trim())
      .includes(origin)
  )
    throw new ShowcaseError(403, "ORIGIN", "허용되지 않은 접속 주소입니다.");
  const claim = await verifyToken(
    new URL(request.url).searchParams.get("ticket") ?? "",
    env.SHOWCASE_TICKET_SECRET,
    "room",
  );
  const guest = GuestSessionSchema.safeParse(claim?.guest);
  if (
    !claim ||
    Number(claim.exp) > Date.now() + 65000 ||
    claim.roomId !== ROOM_ID ||
    claim.protocolVersion !== 1 ||
    !guest.success ||
    guest.data.expiresAt <= Date.now()
  )
    throw new ShowcaseError(
      401,
      "TICKET",
      "입장권이 만료되었습니다. 다시 입장해 주세요.",
    );
  return guest.data;
}
