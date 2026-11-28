import { ShowcaseError } from "./errors";
export async function readBody(request: Request, max = 16384): Promise<string> {
  if (Number(request.headers.get("content-length")) > max)
    throw new ShowcaseError(413, "TOO_LARGE", "입력한 내용이 너무 큽니다.");
  if (!request.body) return "";
  const reader = request.body.getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const item = await reader.read();
    if (item.done) break;
    size += item.value.byteLength;
    if (size > max) {
      await reader.cancel();
      throw new ShowcaseError(413, "TOO_LARGE", "입력한 내용이 너무 큽니다.");
    }
    parts.push(item.value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const part of parts) {
    bytes.set(part, offset);
    offset += part.length;
  }
  return new TextDecoder().decode(bytes);
}
export function errorResponse(error: unknown): Response {
  const known = error instanceof ShowcaseError;
  const status = known ? error.status : 503;
  return Response.json(
    {
      error: known
        ? error.message
        : "전시장 서버에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.",
      code: known ? error.code : "UNAVAILABLE",
    },
    {
      status,
      headers: {
        "Cache-Control": "private, no-store",
        ...(known && error.retryAfter
          ? { "Retry-After": String(error.retryAfter) }
          : {}),
      },
    },
  );
}
