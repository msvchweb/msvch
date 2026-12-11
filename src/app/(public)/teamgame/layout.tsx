import type { Metadata } from "next";
import "@/components/teamgame/teamgame.css";

export const metadata: Metadata = {
  title: "팀플레이",
  description: "명성비전교회 팀 대항 미니게임",
  robots: { index: false, follow: false },
};
export default function GameLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <main className="tg">{children}</main>;
}
