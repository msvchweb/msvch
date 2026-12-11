import type { Board } from "../../../../shared/teamgame/protocol";

export interface Play {
  size: number;
  seed: number;
  score: number;
  secondary: number;
  stage: number;
  moves: number;
  tiles: number[];
  votes: number[];
  progress: number[];
  done: boolean;
  note: string;
}
export interface Rules {
  unit: string;
  board: (state: Play, seat: number) => Board;
  choose: (state: Play, seat: number, choice: number, elapsed: number) => void;
  advance?: (state: Play, elapsed: number) => void;
  label?: (state: Play) => string;
}
export function fresh(size: number, seed: number): Play {
  return {
    size,
    seed,
    score: 0,
    secondary: 0,
    stage: 0,
    moves: 0,
    tiles: [],
    votes: Array(size).fill(-1),
    progress: Array(size).fill(0),
    done: false,
    note: "",
  };
}

// The seed is shared across teams. Only a player's own clues go into Board.
export function sample(s: Play, limit: number, salt = 0): number {
  let n =
    s.seed ^
    Math.imul(s.stage + 1, 0x85ebca6b) ^
    Math.imul(salt + 1, 0x9e3779b1);
  n = Math.imul(n ^ (n >>> 16), 0x7feb352d);
  n = Math.imul(n ^ (n >>> 15), 0x846ca68b);
  return ((n ^ (n >>> 16)) >>> 0) % limit;
}

export function next(s: Play, count: number, success: boolean) {
  s.note = success ? "성공!" : "아쉬워요";
  if (success) s.score++;
  s.stage++;
  s.tiles = [];
  s.votes.fill(-1);
  s.done = s.stage >= count;
}

export function turn(s: Play, seat: number, offset = 0) {
  return seat === (s.stage + offset) % s.size;
}

export function wait(
  prompt: string,
  hint = "다음 차례를 기다려 주세요.",
): Board {
  return { prompt, hint, choices: [] };
}
export function range(n: number) {
  return Array.from({ length: n }, (_, i) => i);
}
export const arrows = ["↑", "→", "↓", "←"];
export const paths = ["왼쪽", "가운데", "오른쪽"];
export function selected(
  s: Play,
  seat: number,
  choices: string[],
  prompt: string,
): Board {
  return { prompt, choices, selected: s.votes[seat] };
}
export function percent(s: Play) {
  return Math.round(s.score * 100) / 100 + "%";
}
