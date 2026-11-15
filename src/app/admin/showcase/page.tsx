import Link from "next/link";
import { ShowcaseAdmin } from "@/components/showcase/ShowcaseAdmin";
import { requireShowcaseAdmin } from "@/lib/showcase/admin";
export const dynamic = "force-dynamic";
export default async function Page() {
  try {
    await requireShowcaseAdmin();
  } catch {
    return (
      <div className="p-8">
        <h1 className="text-xl font-bold">전시장 관리자 권한이 필요합니다.</h1>
        <Link href="/admin" className="mt-4 inline-block underline">
          관리자 홈으로
        </Link>
      </div>
    );
  }
  return <ShowcaseAdmin />;
}
