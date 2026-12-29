import { createClient } from "@/lib/supabase/server";
import { isTeamMember } from "../../../content";

export const dynamic = "force-dynamic";

/** 비공개 보관함의 악보 한 장. 등록된 선교팀원에게만 보낸다. */
export async function GET(_: Request, { params }: { params: Promise<{ song: string; sheet: string }> }) {
  const { song, sheet } = await params;
  if (!/^([1-9]|1\d|2[0-7])$/.test(song) || !/^([1-9]|1\d|20)$/.test(sheet)) {
    return new Response(null, { status: 404 });
  }
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user || user.is_anonymous) return new Response(null, { status: 401 });
  if (!(await isTeamMember(db, user.id))) return new Response(null, { status: 403 });
  const { data } = await db.storage.from("thai27").download(`scores/${song.padStart(2, "0")}-${sheet}.webp`);
  if (!data) return new Response(null, { status: 404 });
  return new Response(data, {
    headers: { "Content-Type": "image/webp", "Cache-Control": "private, no-store" },
  });
}
