import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { publicGuide } from "../public-guide";
import shared from "./_content/public.json";
import type { Block, BookPage, HandbookView, Scores } from "./types";

const BUCKET = "thai27";
const memberPages = shared.pages as BookPage[];

const teamFile = z.object({
  version: z.literal(1),
  pages: z
    .array(
      z.object({
        n: z.number().int(),
        folio: z.string().nullable(),
        slug: z.string(),
        kind: z.string(),
        title: z.string(),
        blocks: z.array(z.looseObject({ type: z.string() })),
      }),
    )
    .length(memberPages.length),
});
const scoreFile = z.record(
  z.string().regex(/^\d{1,2}$/),
  z.object({ sheets: z.number().int().min(1).max(20), key: z.string().optional() }),
);

/** 일정표 쪽(책자 8~10쪽)에는 상세 대신 이미 공개된 날짜별 요약을 보여준다. */
function withSummary(page: BookPage): BookPage {
  const first = { "8": 0, "9": 2, "10": 4 }[page.slug];
  if (first === undefined) return page;
  const blocks = publicGuide.days.slice(first, first + 2).map(([label, route, ...items], i): Block => {
    const [, dow] = label.split(" ");
    return {
      type: "day",
      date: `2/${14 + first + i}`,
      dow,
      route,
      rows: items.map((item) => {
        const [time, kind] = item.split("|");
        return { time, kind, detail: "", note: "" };
      }),
    };
  });
  return { ...page, locked: false, partial: true, blocks };
}

export async function isTeamMember(db: SupabaseClient, userId: string) {
  const { data } = await db.from("thai27_members").select("id").eq("id", userId).maybeSingle();
  return Boolean(data);
}

async function readJson(db: SupabaseClient, name: string): Promise<unknown> {
  const { data } = await db.storage.from(BUCKET).download(name);
  return data ? JSON.parse(await data.text()) : null;
}

export async function loadScores(db: SupabaseClient): Promise<Scores> {
  try {
    const parsed = scoreFile.safeParse(await readJson(db, "scores.json"));
    return parsed.success ? parsed.data : {};
  } catch {
    return {};
  }
}

export async function loadHandbook(db: SupabaseClient, userId: string): Promise<HandbookView> {
  const base = { audioVersion: shared.audio, scores: {} as Scores };
  const pages = memberPages.map(withSummary);
  try {
    if (!(await isTeamMember(db, userId))) return { ...base, access: "member", pages };
  } catch {
    return { ...base, access: "member", pages };
  }
  try {
    const parsed = teamFile.safeParse(await readJson(db, "handbook.json"));
    if (parsed.success) {
      return {
        ...base,
        access: "team",
        pages: parsed.data.pages as unknown as BookPage[],
        scores: await loadScores(db),
      };
    }
  } catch {
    // 팀원용 파일이 없거나 깨졌으면 교인용 화면으로 연다.
  }
  return { ...base, access: "team-pending", pages };
}
