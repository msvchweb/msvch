import { z } from "zod";
import { command, createRoom, joinRoom } from "./protocol";

export const operation = z.discriminatedUnion("kind", [
  createRoom.extend({ kind: z.literal("create") }),
  joinRoom.extend({ kind: z.literal("join") }),
  command.extend({ kind: z.literal("command") }),
  z.object({ kind: z.literal("status") }),
  z.object({ kind: z.literal("ticket") }),
]);
export const envelope = z.object({
  actor: z.object({
    role: z.enum(["host", "player", "display"]),
    id: z.string().max(128),
  }),
  operation,
  expires: z.number(),
});
export type Envelope = z.infer<typeof envelope>;

export async function mac(secret: string, text: string) {
  if (secret.length < 32)
    throw new Error("게임 서버 서명 키 설정을 확인해 주세요.");
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const bytes = new Uint8Array(
    await crypto.subtle.sign("HMAC", key, encoder.encode(text)),
  );
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}
