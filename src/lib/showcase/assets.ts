import "server-only";
import { getR2Config } from "@/lib/r2/client";
import { signRequest } from "@/lib/r2/sign";
import { ShowcaseError } from "../../../shared/showcase/errors";
export async function verifyShowcaseAsset(
  key: string,
  kind: "image" | "pdf",
): Promise<void> {
  const valid =
    kind === "image"
      ? /^showcase-images\/[A-Za-z0-9_/-]+\.(jpg|jpeg|png|webp)$/
      : /^showcase-documents\/[A-Za-z0-9_/-]+\.pdf$/;
  if (!valid.test(key))
    throw new ShowcaseError(
      400,
      "INVALID_ASSET",
      "전시장에 업로드한 파일을 선택해 주세요.",
    );
  const config = getR2Config();
  const url = new URL(`${config.endpoint}/${config.bucket}/${key}`);
  const headers = await signRequest({
    credentials: config.credentials,
    method: "HEAD",
    url,
  });
  const response = await fetch(url, {
    method: "HEAD",
    headers,
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
  });
  const size = Number(response.headers.get("content-length")),
    mime = response.headers.get("content-type")?.split(";")[0];
  const types =
    kind === "image"
      ? ["image/jpeg", "image/png", "image/webp"]
      : ["application/pdf"];
  if (
    !response.ok ||
    !Number.isFinite(size) ||
    size <= 0 ||
    size > (kind === "image" ? 5 : 20) * 1024 * 1024 ||
    !types.includes(mime ?? "")
  )
    throw new ShowcaseError(
      400,
      "INVALID_ASSET",
      "파일 형식이나 실제 크기를 확인해 주세요.",
    );
}
