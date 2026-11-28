import "server-only";
import type { NextRequest } from "next/server";
import { createApiClient } from "@/lib/supabase/api";
import { canAccessAdminPath } from "@/lib/admin-permissions";
import { ShowcaseError } from "../../../shared/showcase/errors";
export async function requireShowcaseAdmin(
  request?: NextRequest,
): Promise<{ userId: string }> {
  const supabase = await createApiClient(request);
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user)
    throw new ShowcaseError(401, "UNAUTHORIZED", "로그인이 필요합니다.");
  const { data, error: roleError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();
  if (roleError)
    throw new ShowcaseError(
      503,
      "UNAVAILABLE",
      "관리 권한을 확인하지 못했습니다.",
    );
  if (!canAccessAdminPath(data?.role, "/admin/showcase"))
    throw new ShowcaseError(
      403,
      "FORBIDDEN",
      "전시장 관리자 권한이 필요합니다.",
    );
  return { userId: user.id };
}
