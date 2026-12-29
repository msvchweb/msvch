import { requireMissionMember } from "../access";
import Book from "./Book";
import { loadHandbook } from "./content";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "2027 태국 선교 핸드북",
  robots: { index: false, follow: false },
};

export default async function HandbookPage({ searchParams }: { searchParams: Promise<{ p?: string | string[] }> }) {
  const { p } = await searchParams;
  const start = typeof p === "string" ? p : "";
  const { db, user } = await requireMissionMember(
    "/mission/thailand-2027/handbook" + (start ? "?p=" + encodeURIComponent(start) : ""),
  );
  return <Book view={await loadHandbook(db, user.id)} start={start} />;
}
