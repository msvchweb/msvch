import { viewer } from "../../server";

export async function GET(_: Request, { params }: { params: Promise<{ team: string }> }) {
  const { team } = await params;
  const { db } = await viewer(team);
  const { data, error } = await db
    .from("thai27_posts")
    .select("id,title")
    .eq("board_id", team)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(2);
  if (error) return new Response(null, { status: 503 });
  return Response.json(data, { headers: { "Cache-Control": "private, no-store" } });
}
