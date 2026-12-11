import { z } from "zod";

export const codePattern = /^[A-Z0-9]{8}$/;
export const maxPlayers = 40;
export const reconnectGraceMs = 10_000;
export const heartbeatMs = 5_000;
export type Role = "host" | "player" | "display";
export type Phase =
  "lobby" | "briefing" | "countdown" | "playing" | "results" | "closed";
export const createRoom = z.object({
  requestId: z.string().uuid(),
  game: z.number().int().min(1).max(25).optional(),
  teams: z
    .array(z.string().trim().min(1).max(14))
    .min(2)
    .max(8)
    .refine((names) => new Set(names).size === names.length),
});
export const joinRoom = z.object({ team: z.number().int().min(0).max(7) });
export const command = z.object({
  requestId: z.string().uuid(),
  expectedRevision: z.number().int().nonnegative(),
  type: z.enum(["select", "start", "cancel", "close", "represent", "removeOffline"]),
  game: z.number().int().optional(),
  member: z.object({
    team: z.number().int().min(0).max(7),
    number: z.number().int().min(1).max(maxPlayers),
  }).optional(),
});
export type Command = z.infer<typeof command>;

export const input = z.object({
  type: z.literal("input"),
  roundId: z.string().uuid(),
  seq: z.number().int().min(1).max(1000000),
  step: z.number().int().nonnegative(),
  cover: z.number().int().min(0).max(maxPlayers - 1).optional(),
  action: z.number().int().min(0).max(100),
});
export type Input = z.infer<typeof input>;

export interface Board {
  prompt: string;
  hint?: string;
  cells?: string[];
  width?: number;
  choices: string[];
  selected?: number;
  columns?: number;
  disabled?: number[];
  path?: number[];
  step?: number;
}
export interface Result {
  team: number;
  rank: number;
  points: number;
  label: string;
}
export interface Snapshot {
  phase: Phase;
  revision: number;
  serial: number;
  serverNow: number;
  teams: {
    name: string;
    count: number;
    connected?: number;
    total: number;
    label: string;
    score: number;
  }[];
  round: { id: string; game: number; startAt: number; endAt: number } | null;
  offline?: { team: number; number: number; removable: boolean }[];
  me?: {
    team: number;
    number: number;
    representative: boolean;
    seq: number;
    board?: Board;
    covers?: { seat: number; board: Board }[];
  };
  history: { id: string; game: number; results: Result[] }[];
}
