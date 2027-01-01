import "server-only";
import { createServiceClient } from "@/lib/supabase/api";
import { requireMissionMember } from "../access";
import { boardRoot, findTeam } from "./teams";
import { notFound } from "next/navigation";

export async function viewer(team: string, suffix = "") {
  const match = findTeam(team);
  if (!match) notFound();
  const { user } = await requireMissionMember(boardRoot + "/" + team + suffix);
  const db = createServiceClient();
  const [profile, identity] = await Promise.all([
    db
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single()
      .throwOnError(),
    db
      .from("thai27_names")
      .select("name")
      .eq("id", user.id)
      .maybeSingle()
      .throwOnError(),
  ]);
  return {
    db,
    id: user.id,
    name: identity.data?.name as string | undefined,
    admin: ["admin", "master"].includes(profile.data.role),
    label: match[1],
  };
}

export const bucket = "thai27-photos";
export async function cleanup(db: ReturnType<typeof createServiceClient>) {
  // Expired drafts cannot be attached again. Leave failed removals in the queue.
  const now = new Date().toISOString();
  const { data } = await db
    .from("thai27_photos")
    .select("id")
    .is("post_id", null)
    .lte("expires_at", now)
    .order("expires_at")
    .limit(30);
  if (!data?.length) return;
  const ids = data.map((row) => row.id);
  const { error } = await db.storage
    .from(bucket)
    .remove(ids.map((id) => id + ".webp"));
  if (!error)
    await db
      .from("thai27_photos")
      .delete()
      .in("id", ids)
      .is("post_id", null)
      .lte("expires_at", now);
}
