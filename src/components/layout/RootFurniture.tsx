"use client";

import { usePathname } from "next/navigation";

interface RootFurnitureProps {
  navigation: React.ReactNode;
  footer: React.ReactNode;
  chatbot: React.ReactNode;
  noticeBanner: React.ReactNode;
  children: React.ReactNode;
}

export function RootFurniture({
  navigation,
  footer,
  chatbot,
  noticeBanner,
  children,
}: RootFurnitureProps) {
  const pathname = usePathname();
  const isShowcase = pathname === "/ai-course/showcase" || pathname.startsWith("/ai-course/showcase/");

  // Showcase views supply their own main landmark and navigation.
  if (isShowcase || pathname === "/mission/thailand-2027" || pathname === "/mission/thailand-2027/handbook" ||
      pathname.startsWith("/mission/thailand-2027/boards/")) return <>{children}</>;
  if (pathname === "/teamgame" || pathname.startsWith("/teamgame/")) {
    return <>{children}</>;
  }
  
  // 가입 페이지(/regist) 및 링크 모음(/links 하위 포함)에서는 모든 글로벌 UI 요소를 숨김
  const isStandalone = pathname === "/regist" || pathname.startsWith("/links");

  if (isStandalone) {
    return <main className="flex-1">{children}</main>;
  }

  return (
    <>
      {navigation}
      <main className="flex-1 pb-14 lg:pb-0">{children}</main>
      {footer}
      {chatbot}
      {noticeBanner}
    </>
  );
}
