import { DisplayScreen } from "@/components/teamgame/DisplayScreen";

export default async function DisplayPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  return <DisplayScreen key={code} code={code.toUpperCase()} />;
}
