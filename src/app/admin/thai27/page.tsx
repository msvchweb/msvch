import { redirect } from "next/navigation";
import { loadAccounts } from "./actions";
import Roster from "./Roster";

export const metadata = { title: "태국 선교팀 관리" };

export default async function Page() {
  const accounts = await loadAccounts();
  if (!accounts) redirect("/admin?notice=no_permission");
  return <Roster accounts={accounts} />;
}
