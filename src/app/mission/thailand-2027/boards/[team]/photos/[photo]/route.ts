import { z } from "zod";
import { viewer, bucket } from "../../../server";
export async function GET(
  request: Request,
  { params }: { params: Promise<{ team: string; photo: string }> },
) {
  const { team, photo } = await params;
  const post = new URL(request.url).searchParams.get("post");
  const { db } = await viewer(team);
  const missing = () => new Response(null, { status: 404 });
  if (
    !z.uuid().safeParse(photo).success ||
    !post ||
    !z.uuid().safeParse(post).success
  )
    return missing();
  const { data } = await db
    .from("thai27_photos")
    .select("id")
    .eq("id", photo)
    .eq("post_id", post)
    .eq("board_id", team)
    .maybeSingle();
  if (!data) return missing();
  const file = await db.storage.from(bucket).download(photo + ".webp");
  return file.data
    ? new Response(file.data.stream(), {
        headers: {
          "Content-Type": "image/webp",
          "Cache-Control": "private, no-store",
        },
      })
    : missing();
}
