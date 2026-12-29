import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { createClient } from "@/lib/supabase/server";
import { THAI_PAGES } from "../../../types";

export const dynamic = "force-dynamic";

/** 책자 한 쪽 분량의 태국어 음성 묶음({ 표현 id: base64 mp3 }). */
export async function GET(_: Request, { params }: { params: Promise<{ page: string; voice: string }> }) {
  const { page, voice } = await params;
  if (!THAI_PAGES.some((n) => String(n) === page) || (voice !== "male" && voice !== "female")) {
    return new Response(null, { status: 404 });
  }
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user || user.is_anonymous) return new Response(null, { status: 401 });
  const body = await readFile(
    join(process.cwd(), "src/app/mission/thailand-2027/handbook/_content/audio", `${page}-${voice}.json`),
  );
  return new Response(new Uint8Array(body), {
    headers: {
      "Content-Type": "application/json",
      // 주소에 음성 버전이 붙으므로 휴대폰에 오래 두어도 된다.
      "Cache-Control": "private, max-age=31536000, immutable",
    },
  });
}
