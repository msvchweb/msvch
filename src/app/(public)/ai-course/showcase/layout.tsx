import { headers } from "next/headers";
import type { ReactNode } from "react";
import { KakaoBrowserHandoff } from "@/components/showcase/KakaoBrowserHandoff";

export default async function ShowcaseLayout({ children }: { children: ReactNode }) {
  const userAgent = (await headers()).get("user-agent") ?? "";
  const kakaoMobile = /KAKAOTALK/i.test(userAgent) && /Android|iPhone|iPad|iPod|Mobile/i.test(userAgent);

  return (
    <>
      {kakaoMobile && <KakaoBrowserHandoff />}
      {children}
    </>
  );
}
