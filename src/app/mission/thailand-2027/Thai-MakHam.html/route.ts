import { redirect } from "next/navigation";
import { requireMissionMember } from "../access";

export const dynamic = "force-dynamic";

/** 예전 발음 듣기 주소로 공유된 링크를 핸드북의 같은 쪽으로 보낸다. */
export async function GET(request: Request) {
  const { search, searchParams } = new URL(request.url);
  await requireMissionMember("/mission/thailand-2027/Thai-MakHam.html" + search);
  const page = searchParams.get("page") ?? "";
  redirect("/mission/thailand-2027/handbook?p=" + (/^1[1-8]$/.test(page) ? page : "11"));
}
