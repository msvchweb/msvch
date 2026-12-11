import { PlayerScreen } from "@/components/teamgame/PlayerScreen";

export default async function JoinPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  return <PlayerScreen key={code} code={code.toUpperCase()} />;
}
