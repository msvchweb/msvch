import { createClient } from "@/lib/supabase/server";
import Guide from "./Guide";
import styles from "./guide.module.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "2027 태국 단기선교", robots: { index: false, follow: false } };

export default async function Page() {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  const path = "/mission/thailand-2027";
  function gate(message: string) {
    return <main className={styles.wrap}><header><small>MSVCH　/　2027</small>
      <h1>태국 단기선교</h1><p>{message}</p>
      <a href={user ? path : "/login?next=" + encodeURIComponent(path)}>{user ? "다시 확인" : "교회 계정으로 로그인"} →</a>
    </header></main>;
  }
  if (!user) return gate("선교팀 전용 페이지입니다.");
  const { data: member, error } = await db.from("thai27_members").select("name,team_no,leader,manager").eq("id", user.id).maybeSingle();
  if (error) return gate("팀원 정보를 불러올 수 없습니다. 운영진에게 문의해 주세요.");
  if (!member) return gate("선교팀 등록 후 이용할 수 있습니다. 담당자에게 문의해 주세요.");
  const {data} = await db.storage.from("thai27").download("mission.json");
  if (!data) return gate("선교 자료를 불러오지 못했습니다.");
  const info = JSON.parse(await data.text());
  return <Guide info={info} member={member} uid={user.id}/>;
}