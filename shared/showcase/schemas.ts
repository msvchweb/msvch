import { z } from "zod";
import { COLORS, REACTIONS } from "./protocol";

const plainText = (max: number, multiline = false) =>
  z
    .string()
    .trim()
    .min(1)
    .refine(
      (value) => Array.from(value).length <= max,
      `최대 ${max}자까지 입력해 주세요.`,
    )
    .refine(
      (value) =>
        Array.from(value).every((c) => {
          const n = c.codePointAt(0)!;
          return (
            (n >= 32 && n !== 127) || (multiline && (n === 10 || n === 13))
          );
        }),
      "제어 문자는 사용할 수 없습니다.",
    );
export const GuestInputSchema = z
  .object({
    nickname: plainText(20),
    color: z.enum(
      Object.keys(COLORS) as [
        keyof typeof COLORS,
        ...Array<keyof typeof COLORS>,
      ],
    ),
  })
  .strict();
export const GuestSessionSchema = GuestInputSchema.extend({
  visitorId: z.uuid(),
  expiresAt: z.number().int().positive(),
});
export const ActorSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("public") }).strict(),
  z
    .object({ kind: z.literal("system"), ipHash: z.string().min(16).max(128) })
    .strict(),
  z
    .object({
      kind: z.literal("guest"),
      guest: GuestSessionSchema,
      ipHash: z.string().min(16).max(128),
    })
    .strict(),
  z.object({ kind: z.literal("admin"), userId: z.uuid() }).strict(),
]);
export const ClientMessageSchema = z.discriminatedUnion("type", [
  z
    .object({
      type: z.literal("move"),
      seq: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
      x: z.number().finite(),
      y: z.number().finite(),
      direction: z.enum(["up", "down", "left", "right"]),
      moving: z.boolean(),
    })
    .strict(),
  z
    .object({
      type: z.literal("chat.send"),
      clientMessageId: z.uuid(),
      body: plainText(200, true),
    })
    .strict(),
]);
export const GuideChatInputSchema = z.object({ clientMessageId: z.uuid() }).strict();
export const GuideChatContextSchema = GuideChatInputSchema.extend({ visitorId: z.uuid() });
export const GuideChatReplySchema = z.object({
  questionId: z.uuid(),
  answer: plainText(600, true),
}).strict();
export const ReactionKindSchema = z.enum(
  Object.keys(REACTIONS) as [
    keyof typeof REACTIONS,
    ...Array<keyof typeof REACTIONS>,
  ],
);
export const CommentInputSchema = z
  .object({ clientRequestId: z.uuid(), body: plainText(300, true) })
  .strict();
export const ReactionInputSchema = z.object({ active: z.boolean() }).strict();
const httpsUrl = z
  .url()
  .max(2048)
  .refine((value) => {
    try {
      const url = new URL(value);
      return url.protocol === "https:" && !url.username && !url.password;
    } catch {
      return false;
    }
  }, "HTTPS 주소를 입력해 주세요.");
const key = (prefix: string, ext: string) =>
  z
    .string()
    .max(512)
    .refine(
      (value) =>
        value === "" ||
        new RegExp(`^${prefix}/[A-Za-z0-9_/-]+\\.(${ext})$`).test(value),
      "전시장 파일을 선택해 주세요.",
    );
export const ProjectInputSchema = z
  .object({
    slug: z
      .string()
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
      .min(1)
      .max(60),
    boothNumber: z.number().int().min(1).max(7),
    title: plainText(80),
    authorName: plainText(40),
    summary: plainText(160),
    description: plainText(3000, true),
    appUrl: httpsUrl,
    thumbnailKey: key("showcase-images", "jpg|jpeg|png|webp"),
    presentationKey: key("showcase-documents", "pdf"),
    presentationUrl: z.union([httpsUrl, z.literal("")]),
    isPublished: z.boolean(),
  })
  .strict()
  .refine(
    (value) => !value.presentationKey || !value.presentationUrl,
    "PDF 또는 발표자료 링크 중 하나를 선택해 주세요.",
  );
export const ModerationSchema = z
  .object({
    action: z.enum([
      "comment.hide",
      "comment.restore",
      "chat.hide",
      "player.mute",
      "player.unmute",
    ]),
    id: z.uuid(),
  })
  .strict();
export const SettingsSchema = z
  .object({ realtimeEnabled: z.boolean() })
  .strict();
