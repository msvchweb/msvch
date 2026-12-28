import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function requireMissionMember(next: string) {
  const db = await createClient();
  const { data: { user }, error } = await db.auth.getUser();
  if (error || !user || user.is_anonymous) {
    redirect("/login?next=" + encodeURIComponent(next));
  }
  return { db, user };
}
