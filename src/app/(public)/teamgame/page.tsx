import { HostConsole } from "@/components/teamgame/HostConsole";

export default async function TeamgamePage({
  searchParams,
}: {
  searchParams: Promise<{ room?: string }>;
}) {
  const { room } = await searchParams;
  return (
    <HostConsole
      key={room}
      code={typeof room === "string" ? room.toUpperCase() : ""}
    />
  );
}
