import type { NextRequest } from "next/server";
import { handleGame } from "@/lib/teamgame/api";

async function handle(
  request: NextRequest,
  context: { params: Promise<{ path?: string[] }> },
) {
  return handleGame(request, (await context.params).path ?? []);
}

export { handle as GET, handle as POST };
