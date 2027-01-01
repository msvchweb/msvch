"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/api";
import { canAccessAdminPath } from "@/lib/admin-permissions";

const path = "/admin/thai27";
async function authorize() {
  const db = await createClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user || user.is_anonymous) return null;
  const { data } = await db
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();
  return canAccessAdminPath(data?.role, path) ? user.id : null;
}

const name = z.string().trim().min(1).max(60);
const member = z.object({
  name,
  team_no: z.number().int().min(1).max(3).nullable(),
  leader: z.boolean(),
  manager: z.boolean(),
});
const state = z.object({
  member: member.nullable(),
  boardName: name.nullable(),
});
export type MemberState = z.infer<typeof state>;
export type Account = MemberState & {
  id: string;
  profileName: string;
  email: string;
};

export async function loadAccounts(): Promise<Account[] | null> {
  if (!(await authorize())) return null;
  const db = createServiceClient();
  const [profiles, members, names] = await Promise.all([
    db.from("profiles").select("id,name,email").order("name").throwOnError(),
    db
      .from("thai27_members")
      .select("id,name,team_no,leader,manager")
      .throwOnError(),
    db.from("thai27_names").select("id,name").throwOnError(),
  ]);
  const roster = new Map(members.data.map(({ id, ...fields }) => [id, fields]));
  const approved = new Map(names.data.map((row) => [row.id, row.name]));
  return profiles.data
    .map(({ id, name, email }) => ({
      id,
      profileName: name || "",
      email: email || "",
      member: roster.get(id) ?? null,
      boardName: approved.get(id) ?? null,
    }))
    .sort((a, b) => Number(!!b.member) - Number(!!a.member));
}

const change = z.object({
  id: z.uuid(),
  expected: z.object({
    member: member
      .extend({ name: z.string(), team_no: z.number().nullable() })
      .nullable(),
    boardName: z.string().nullable(),
  }),
  next: state,
});

export async function saveAccount(input: z.input<typeof change>) {
  const actor = await authorize();
  if (!actor) return "관리자 권한이 필요합니다.";
  const parsed = change.safeParse(input);
  if (!parsed.success) return "실명과 이동 조를 확인해 주세요.";
  const { id, expected, next } = parsed.data;
  if (next.member?.leader && !next.member.team_no)
    return "조장은 이동 조를 선택해 주세요.";
  const { error } = await createServiceClient().rpc("thai27_save_member", {
    actor,
    target: id,
    expected,
    membership: next.member,
    board_name: next.boardName,
  });
  if (error?.code === "40001")
    return "다른 관리자가 변경했습니다. 새로고침 후 다시 확인해 주세요.";
  if (error?.code === "PGRST202")
    return "관리 기능 설치가 필요합니다. setup/thai27-admin.sql을 적용해 주세요.";
  if (error) return "저장에 실패했습니다. 입력 내용과 연결을 확인해 주세요.";
  revalidatePath(path);
  return null;
}
