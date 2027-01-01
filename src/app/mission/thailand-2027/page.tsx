import { z } from "zod";
import Link from "next/link";
import { requireMissionMember } from "./access";
import Guide from "./Guide";
import { publicGuide } from "./public-guide";

export const dynamic = "force-dynamic";
export const metadata = { title: "2027 태국 단기선교", robots: { index: false, follow: false } };

const rows = z.array(z.array(z.string()).min(2));
const missionData = z.object({
  days: rows.length(6),
  groups: rows.length(3),
  teams: rows.length(6),
  teamNames: z.array(z.string()).length(6),
  officers: rows.min(1),
  duties: z.array(z.object({
    role: z.string(), detail: z.string(), owner: z.string(), note: z.string(),
  })).optional(),
  rooms: rows.min(1),
  contacts: rows.min(1),
});

const ministryCards = z.object({
  type: z.literal("cards"),
  rows: z.array(z.object({
    label: z.string().trim().min(1),
    fields: z.array(z.object({ name: z.string(), text: z.string() })),
  })).min(1),
});

function readMinistries(pages: unknown) {
  const index = z.array(z.object({ slug: z.string(), blocks: z.array(z.unknown()) })).safeParse(pages);
  if (!index.success) return;
  const blocks = index.data.find(page => page.slug === "4")?.blocks;
  if (!blocks) return;
  const heading = z.object({ type: z.literal("h2"), text: z.literal("사역팀 구성") });
  const position = blocks.findIndex(block => heading.safeParse(block).success);
  if (position < 0) return;
  return ministryCards.safeParse(blocks[position + 1]).data?.rows;
}

async function teamView() {
  const { db, user } = await requireMissionMember("/mission/thailand-2027");
  try {
    const {data: member} = await db.from("thai27_members").select("name,team_no,leader,manager").eq("id",user.id).maybeSingle();
    if (!member) return null;
    const {data} = await db.storage.from("thai27").download("handbook.json");
    if (!data) return null;
    const book = JSON.parse(await data.text());
    const info = { ...missionData.parse(book.mission), ministries: readMinistries(book.pages) };
    return {info,member,uid:user.id};
  } catch {
    return null;
  }
}

export default async function Page() {
  const team = await teamView();
  return (
    <>
      <Link
        href="/mission/thailand-2027/handbook"
        style={{
          display: "flex", alignItems: "center", justifyContent: "space-between",
          width: "100%", maxWidth: 760, margin: "0 auto", padding: "14px 20px",
          background: "#ffdf9e", color: "#103b37", fontSize: 15, fontWeight: 700,
        }}
      >
        <span>모바일 핸드북 · 태국어 듣기와 찬양</span>
        <span>열기 →</span>
      </Link>
      {team ? (
        <Guide {...team} />
      ) : (
        <Guide info={publicGuide} uid="guest" member={{name:"",team_no:null,leader:false,manager:false}} />
      )}
    </>
  );
}
