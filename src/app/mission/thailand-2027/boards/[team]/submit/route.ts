import sharp from "sharp";
import { z } from "zod";
import {
  BoardPostSchema,
  BoardCommentSchema,
  MAX_BLOG_IMAGE_SIZE,
} from "@/lib/validation";
import { viewer, cleanup, bucket } from "../../server";

const postFields = BoardPostSchema.omit({ images: true }).extend({
  images: z.array(z.uuid()).max(10),
});
const post = z.uuid();
const command = z.discriminatedUnion("action", [
  postFields.extend({ action: z.literal("create"), id: post }),
  postFields.extend({
    action: z.literal("edit"),
    id: post,
    version: z.iso.datetime({ offset: true }),
  }),
  BoardCommentSchema.extend({ action: z.literal("comment"), id: post, post }),
  z.object({ action: z.literal("deletePost"), id: post }),
  z.object({ action: z.literal("deleteComment"), id: post, post }),
  z.object({
    action: z.literal("verify"),
    email: z.email(),
    name: z.string().trim().max(60),
  }),
]);
function fail(error: string, status = 400) {
  return Response.json({ error }, { status });
}
const denied = () => fail("권한을 확인해 주세요.", 403);
const ok = () => Response.json({ ok: true });

async function convert(request: Request) {
  const bytes = await request.arrayBuffer();
  if (bytes.byteLength > MAX_BLOG_IMAGE_SIZE) return null;
  try {
    const source = sharp(Buffer.from(bytes), { limitInputPixels: 50000000 });
    const meta = await source.metadata();
    if (!["jpeg", "png", "webp", "gif"].includes(meta.format)) return null;
    return await source
      .rotate()
      .resize({
        width: 2400,
        height: 2400,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 85 })
      .toBuffer();
  } catch {
    return null;
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ team: string }> },
) {
  if (
    request.headers.get("x-thai-board") !== "1" ||
    request.headers.get("sec-fetch-site") === "cross-site"
  )
    return denied();
  const { team } = await params;
  const { db, id, name, admin } = await viewer(team);
  if (request.headers.get("content-type")?.startsWith("image/")) {
    if (!name) return denied();
    const photo = await convert(request);
    if (!photo || photo.length > MAX_BLOG_IMAGE_SIZE)
      return fail(
        "사진을 읽을 수 없습니다. JPG, PNG 또는 WebP로 다시 선택해 주세요.",
      );
    await cleanup(db);
    const draft = await db
      .from("thai27_photos")
      .insert({ board_id: team, author_id: id })
      .select("id")
      .single()
      .throwOnError();
    const key = draft.data.id;
    const saved = await db.storage
      .from(bucket)
      .upload(key + ".webp", photo, { contentType: "image/webp" });
    if (saved.error) return fail("사진을 저장하지 못했습니다.", 503);
    return Response.json({ id: key });
  }
  const input = command.safeParse(await request.json().catch(() => null));
  if (!input.success) return fail("입력한 내용과 길이를 확인해 주세요.");
  const data = input.data;
  if (data.action === "verify") {
    if (!admin) return denied();
    const target = await db
      .from("profiles")
      .select("id")
      .eq("email", data.email)
      .maybeSingle()
      .throwOnError();
    if (!target.data)
      return fail("해당 이메일로 가입한 회원을 확인할 수 없습니다.");
    if (data.name)
      await db
        .from("thai27_names")
        .upsert({
          id: target.data.id,
          name: data.name,
          verified_by: id,
          verified_at: new Date().toISOString(),
        })
        .throwOnError();
    else
      await db
        .from("thai27_names")
        .delete()
        .eq("id", target.data.id)
        .throwOnError();
    return ok();
  }
  if (data.action === "deletePost") {
    let query = db
      .from("thai27_posts")
      .delete()
      .eq("id", data.id)
      .eq("board_id", team);
    if (!admin) query = query.eq("author_id", id);
    const removed = await query.select("id").maybeSingle().throwOnError();
    if (!removed.data) return denied();
    await cleanup(db);
    return ok();
  }
  if (data.action === "comment" || data.action === "deleteComment") {
    const parent = await db
      .from("thai27_posts")
      .select("id")
      .eq("id", data.post)
      .eq("board_id", team)
      .maybeSingle()
      .throwOnError();
    if (!parent.data) return denied();
    if (data.action === "deleteComment") {
      let query = db
        .from("thai27_comments")
        .delete()
        .eq("post_id", data.post)
        .eq("id", data.id);
      if (!admin) query = query.eq("author_id", id);
      const removed = await query.select("id").maybeSingle().throwOnError();
      return removed.data ? ok() : denied();
    }
    if (!name || !data.content.trim()) return denied();
    const result = await db
      .from("thai27_comments")
      .insert({
        id: data.id,
        post_id: data.post,
        author_id: id,
        content: data.content.trim(),
      });
    if (result.error?.code === "23505") {
      const prior = await db
        .from("thai27_comments")
        .select("id")
        .eq("id", data.id)
        .eq("author_id", id)
        .eq("post_id", data.post)
        .eq("content", data.content.trim())
        .maybeSingle();
      if (prior.data) return ok();
    }
    return result.error ? fail("댓글을 저장하지 못했습니다.") : ok();
  }
  if (!name) return denied();
  const fields = {
    title: data.title.trim(),
    content: data.content.trim(),
    images: data.images,
  };
  if (!fields.title || !fields.content)
    return fail("제목과 본문을 입력해 주세요.");
  if (data.action === "create") {
    const created = await db
      .from("thai27_posts")
      .insert({ ...fields, id: data.id, author_id: id, board_id: team });
    if (created.error?.code === "23505") {
      const prior = await db
        .from("thai27_posts")
        .select("title,content,images")
        .eq("id", data.id)
        .eq("board_id", team)
        .eq("author_id", id)
        .maybeSingle();
      if (prior.data) {
        if (prior.data.title === fields.title && prior.data.content === fields.content &&
            JSON.stringify(prior.data.images) === JSON.stringify(fields.images)) return ok();
        return fail("이전에 등록한 글이 있습니다. 목록에서 해당 글을 확인하고 수정해 주세요.", 409);
      }
    }
    if (created.error)
      return fail(
        "글과 사진을 저장하지 못했습니다. 사진을 다시 선택해 주세요.",
      );
  } else {
    const changed = await db
      .from("thai27_posts")
      .update({ ...fields, updated_at: new Date().toISOString() })
      .eq("id", data.id)
      .eq("board_id", team)
      .eq("author_id", id)
      .eq("updated_at", data.version)
      .select("id")
      .maybeSingle();
    if (!changed.data)
      return fail(
        "수정할 수 없습니다. 최신 글과 첨부 사진을 확인해 주세요.",
        409,
      );
  }
  await cleanup(db);
  return ok();
}
