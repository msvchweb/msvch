import { createClient } from "@/lib/supabase/server";
import Guide from "./Guide";
import { publicGuide } from "./public-guide";
import { cookies } from "next/headers";

export const dynamic = "force-dynamic";
export const metadata = { title: "2027 태국 단기선교", robots: { index: false, follow: false } };

async function teamView() {
  const jar = await cookies();
  if (!jar.getAll().some(({name}) => name.startsWith("sb-") && name.includes("-auth-token"))) return null;
  try {
    const db = await createClient();
    const { data: { user } } = await db.auth.getUser();
    if (!user) return null;
    const {data: member} = await db.from("thai27_members").select("name,team_no,leader,manager").eq("id",user.id).maybeSingle();
    if (!member) return null;
    const {data} = await db.storage.from("thai27").download("mission.json");
    if (!data) return null;
    const info = JSON.parse(await data.text());
    return {info,member,uid:user.id};
  } catch {
    return null;
  }
}

export default async function Page() {
  const team = await teamView();
  if (team) return <Guide {...team}/>;
  return <Guide info={publicGuide} uid="guest" member={{name:"",team_no:null,leader:false,manager:false}}/>;
}
