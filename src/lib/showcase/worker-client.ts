import "server-only";
import type { Actor } from "../../../shared/showcase/protocol";
import { hash, signToken } from "../../../shared/showcase/crypto";
import { ShowcaseError } from "../../../shared/showcase/errors";
export interface SignedOperation {
  method: string;
  path: string;
  body?: unknown;
  actor?: Actor;
}
export function workerOrigin(): URL {
  const value = process.env.SHOWCASE_WORKER_URL;
  if (!value)
    throw new ShowcaseError(
      503,
      "NOT_CONFIGURED",
      "전시장 서버를 준비하고 있습니다.",
    );
  const url = new URL(value);
  if (
    url.protocol !== "https:" &&
    !(
      process.env.NODE_ENV !== "production" &&
      ["localhost", "127.0.0.1"].includes(url.hostname) &&
      url.protocol === "http:"
    )
  )
    throw new ShowcaseError(
      503,
      "NOT_CONFIGURED",
      "전시장 서버 주소를 확인해 주세요.",
    );
  return url;
}
export function roomUrl(): string {
  const url = new URL("/room", workerOrigin());
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  return url.href;
}
export async function callShowcaseWorker<T>(
  operation: SignedOperation,
): Promise<T> {
  if (!operation.path.startsWith("/") || operation.path.startsWith("//"))
    throw new Error("Invalid worker path");
  const body =
    operation.body === undefined ? "" : JSON.stringify(operation.body);
  const token = await signToken(
    {
      aud: "service",
      exp: Date.now() + 60000,
      method: operation.method,
      path: operation.path,
      bodyHash: await hash(body),
      actor: operation.actor ?? { kind: "public" },
    },
    process.env.SHOWCASE_SERVICE_SECRET ?? "",
  );
  const response = await fetch(new URL(operation.path, workerOrigin()), {
    method: operation.method,
    headers: {
      authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    ...(body ? { body } : {}),
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new ShowcaseError(
      response.status,
      typeof error.code === "string" ? error.code : "UNAVAILABLE",
      typeof error.error === "string"
        ? error.error
        : "전시장 서버에 연결하지 못했습니다.",
      Number(response.headers.get("Retry-After")) || undefined,
    );
  }
  return response.json() as Promise<T>;
}
