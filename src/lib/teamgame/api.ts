import { NextResponse, type NextRequest } from "next/server";
import { AuthError, requireAdmin } from "@/lib/admin-auth";
import { z } from "zod";
import {
  codePattern,
  command,
  createRoom,
  joinRoom,
} from "../../../shared/teamgame/protocol";
import { mac, type Envelope } from "../../../shared/teamgame/service";

function reply(payload: object, status = 200) {
  return NextResponse.json(payload, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

async function worker(
  base: URL,
  secret: string,
  code: string,
  actor: Envelope["actor"],
  operation: Envelope["operation"],
) {
  const body = JSON.stringify({
    actor,
    operation,
    expires: Date.now() + 30000,
  });
  const path = "/" + code;
  const result = await fetch(new URL(path, base), {
    method: "POST",
    body,
    cache: "no-store",
    redirect: "error",
    headers: {
      "Content-Type": "application/json",
      "X-Signature": await mac(secret, path + body),
    },
    signal: AbortSignal.timeout(8000),
  });
  if (result.status >= 500) throw new Error();
  return { status: result.status, data: await result.json() };
}

const roleSchema = z.enum(["host", "player", "display"]);
export async function handleGame(req: NextRequest, path: string[]) {
  const [code, action] = path;
  const isPost = req.method === "POST";
  const origin = req.headers.get("origin");
  if (
    isPost &&
    origin &&
    (!URL.canParse(origin) || new URL(origin).host !== req.headers.get("host"))
  ) {
    return reply({ error: "올바른 화면에서 다시 시도해 주세요." }, 403);
  }
  if (
    path.length > 2 ||
    (path.length && !codePattern.test(code)) ||
    (isPost
      ? code && !["join", "ticket", "command"].includes(action)
      : !code || action)
  ) {
    return reply({ error: "방 주소를 확인해 주세요." }, 404);
  }
  try {
    const body = isPost ? await req.json() : {};
    if (!body || typeof body !== "object")
      return reply({ error: "입력값을 확인해 주세요." }, 400);
    const role = !code
      ? "host"
      : action === "join"
        ? "player"
        : roleSchema.parse(
            isPost
              ? body.role
              : (req.nextUrl.searchParams.get("role") ?? "player"),
          );
    const host = role === "host" ? await requireAdmin(req) : null;
    const url = process.env.TEAMGAME_WORKER_URL;
    const secret = process.env.TEAMGAME_SECRET;
    if (!url || !secret || secret.length < 32)
      return reply({ error: "팀게임 서버 연결 설정이 필요합니다." }, 503);
    const base = new URL(url);
    if (
      base.protocol !== "https:" &&
      !["localhost", "127.0.0.1", "[::1]"].includes(base.hostname)
    )
      throw new Error();
    const actor = { role, id: host?.userId ?? "" };
    if (!code) {
      const creation = createRoom.parse(body);
      for (let attempt = 0; attempt < 5; attempt++) {
        const key = await mac(
          secret,
          ["room", actor.id, creation.requestId, attempt].join(":"),
        );
        const candidate = key.slice(0, 8).toUpperCase();
        const response = await worker(base, secret, candidate, actor, {
          kind: "create",
          ...creation,
        });
        if (response.status === 409) continue;
        return response.status === 200
          ? reply({ code: candidate })
          : reply(response.data, response.status);
      }
      return reply(
        { error: "방 생성에 실패했습니다. 다시 시도해 주세요." },
        409,
      );
    }

    const name = "teamgame_" + code;
    let newCookie: string | undefined;
    if (role === "player") {
      const [id, signature] = (req.cookies.get(name)?.value ?? "").split(".");
      if (id && signature === (await mac(secret, name + id))) actor.id = id;
      else {
        actor.id = crypto.randomUUID();
        newCookie = actor.id + "." + (await mac(secret, name + actor.id));
      }
    }
    const operation: Envelope["operation"] =
      action === "join"
        ? { kind: "join", ...joinRoom.parse(body) }
        : action === "command"
          ? { kind: "command", ...command.parse(body) }
          : action === "ticket"
            ? { kind: "ticket" }
            : { kind: "status" };
    const response = await worker(base, secret, code, actor, operation);
    if (response.status !== 200) return reply(response.data, response.status);
    if (action === "ticket") {
      const socket = new URL("/" + code, base);
      socket.protocol = base.protocol === "https:" ? "wss:" : "ws:";
      return reply({ ...response.data, url: socket.href });
    }
    const result = reply(response.data);
    if (newCookie)
      result.cookies.set(name, newCookie, {
        maxAge: 86400,
        httpOnly: true,
        secure: req.nextUrl.protocol === "https:",
        sameSite: "lax",
        path: "/api/teamgame/rooms/" + code,
      });
    return result;
  } catch (e) {
    if (e instanceof AuthError) return reply({ error: e.message }, e.status);
    if (e instanceof z.ZodError || e instanceof SyntaxError)
      return reply({ error: "입력값을 확인해 주세요." }, 400);
    return reply(
      {
        error: "팀게임 서버에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.",
      },
      503,
    );
  }
}
