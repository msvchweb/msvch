const encoder = new TextEncoder();
function encode(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
}
function decode(value: string): Uint8Array {
  return Uint8Array.from(
    atob(value.replaceAll("-", "+").replaceAll("_", "/")),
    (c) => c.charCodeAt(0),
  );
}
async function key(secret: string): Promise<CryptoKey> {
  if (secret.length < 32) throw new Error("전시장 서명 키 설정이 필요합니다.");
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}
export async function hash(value: string): Promise<string> {
  return encode(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", encoder.encode(value)),
    ),
  );
}
export async function signToken(
  payload: Record<string, unknown> & { aud: string; exp: number },
  secret: string,
): Promise<string> {
  const body = encode(encoder.encode(JSON.stringify(payload)));
  const signature = await crypto.subtle.sign(
    "HMAC",
    await key(secret),
    encoder.encode(body),
  );
  return `${body}.${encode(new Uint8Array(signature))}`;
}
export async function verifyToken(
  token: string,
  secret: string,
  audience: string,
  now = Date.now(),
): Promise<Record<string, unknown> | null> {
  try {
    if (token.length > 8192) return null;
    const parts = token.split(".");
    if (
      parts.length !== 2 ||
      !/^[A-Za-z0-9_-]+$/.test(parts[0]) ||
      !/^[A-Za-z0-9_-]+$/.test(parts[1])
    )
      return null;
    if (
      !(await crypto.subtle.verify(
        "HMAC",
        await key(secret),
        decode(parts[1]) as Uint8Array<ArrayBuffer>,
        encoder.encode(parts[0]),
      ))
    )
      return null;
    const result = JSON.parse(new TextDecoder().decode(decode(parts[0])));
    if (
      !result ||
      result.aud !== audience ||
      typeof result.exp !== "number" ||
      !Number.isFinite(result.exp) ||
      result.exp <= now
    )
      return null;
    return result;
  } catch {
    return null;
  }
}
