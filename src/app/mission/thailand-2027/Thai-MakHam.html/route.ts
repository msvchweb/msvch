import { createReadStream } from "node:fs";
import { join } from "node:path";
import { Readable } from "node:stream";
import { requireMissionMember } from "../access";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { search } = new URL(request.url);
  await requireMissionMember("/mission/thailand-2027/Thai-MakHam.html" + search);
  const file = createReadStream(
    join(process.cwd(), "src/app/mission/thailand-2027/_assets/Thai-MakHam.html"),
  );
  return new Response(Readable.toWeb(file) as ReadableStream<Uint8Array>, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, no-store",
    },
  });
}
