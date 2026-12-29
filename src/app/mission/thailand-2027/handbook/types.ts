export type Voice = "male" | "female";

export interface Spoken {
  phon: string;
  thai: string;
  audio: boolean;
}
export interface Phrase {
  id: string;
  ko: string;
  number?: boolean;
  example?: string;
  male?: Spoken;
  female?: Spoken;
}
export interface ScheduleRow {
  time: string;
  kind: string;
  detail: string;
  note: string;
}
export interface CardRow {
  label: string;
  group?: string;
  fields: { name: string; text: string }[];
}
export interface Song {
  type: "song";
  n: number;
  title: string;
  key: string;
  lines: { text: string; refrain?: boolean }[];
}

export type Block =
  | { type: "h2" | "h3"; text: string }
  | { type: "p"; text: string; note?: boolean }
  | { type: "list"; items: string[] }
  | { type: "flow"; steps: string[] }
  | { type: "quote"; text: string; cite: string }
  | { type: "cards"; rows: CardRow[] }
  | { type: "day"; date: string; dow: string; route: string; rows: ScheduleRow[] }
  | { type: "qt"; day: string; dow: string; title: string; ref: string }
  | { type: "scripture"; verses: { n: string; text: string }[] }
  | { type: "writing" }
  | { type: "toc"; items: { title: string; page: number }[] }
  | { type: "songs"; items: { n: number; title: string }[] }
  | { type: "phrases"; items: Phrase[] }
  | { type: "colophon"; lines: string[] }
  | Song;

export interface BookPage {
  /** 표지를 1로 센 순번. 화면에는 보여주지 않는다. */
  n: number;
  /** 인쇄본 하단 번호. */
  folio: string | null;
  /** 주소의 ?p= 값. */
  slug: string;
  kind: string;
  title: string;
  /** 쪽 전체가 선교팀 전용. */
  locked?: boolean;
  /** 일부 내용만 선교팀 전용. */
  partial?: boolean;
  blocks: Block[];
}

/** 곡 번호 → 악보 장수와 악보의 조성. */
export type Scores = Record<string, { sheets: number; key?: string }>;

export interface HandbookView {
  access: "member" | "team" | "team-pending";
  pages: BookPage[];
  scores: Scores;
  audioVersion: string;
}

export const THAI_PAGES = [11, 12, 13, 14, 15, 16, 17, 18] as const;
