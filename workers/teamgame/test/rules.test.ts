import { expect, it } from "vitest";
import { rules } from "../src/games";
import { fresh, range } from "../src/games/rules";

it("allows a perfect run using only the two visible mirrors", () => {
  const g = rules[8];
  for (const seed of range(16)) {
    const s = fresh(1, seed);
    for (const stage of range(10)) {
      const b = g.board(s, 0).cells!;
      const target = b.indexOf("✉");
      const up = target < 3;
      const right = target % 3 === 2;
      if (b[4] !== (up ? "╱" : "╲")) g.choose(s, 0, 0, 0);
      if (b[up ? 1 : 7] !== (up === right ? "╱" : "╲")) g.choose(s, 0, 1, 0);
      g.choose(s, 0, 2, 0);
      expect(s.score).toBe(stage + 1);
    }
    expect(s.done).toBe(true);
  }
});
it("rotates the launch point but keeps the reported origin fixed after launch", () => {
  const g = rules[17],
    s = fresh(3, 77);
  g.advance!(s, 2500);
  expect(g.board(s, 0).cells!.indexOf("●")).toBe(2);
  g.choose(s, 0, 0, 2500);
  g.advance!(s, 4900);
  expect(g.board(s, 0).prompt).toContain("3번");
  const steps = Number(g.board(s, 1).prompt.match(/(\d+)칸/)![1]);
  g.choose(s, 1, (2 + steps) % 4, 4900);
  expect(s.score).toBe(1);
  expect(g.board(s, 1).choices).toEqual(["화물 발사"]);
});
it("covers each roof section once with identical weather despite different team sizes", () => {
  const g = rules[19];
  const rain = (size: number) => {
    const s = fresh(size, 3);
    const positions = range(9).map((i) => {
      const position = g
        .board(s, i % size)
        .cells!.findIndex((v) => v.includes("☂"));
      g.choose(s, (i + 1) % size, position, 0);
      return position;
    });
    expect(new Set(positions).size).toBe(9);
    expect(s.score).toBe(9);
    expect(s.done).toBe(true);
    return positions;
  };
  expect(rain(2)).toEqual(rain(5));
});
it("rotates odd waiting players and permits full credit with an odd team size", () => {
  const g = rules[22],
    s = fresh(5, 21);
  const waiting = new Set<number>();
  for (const round of range(6)) {
    const pairs = new Map<string, number>();
    const boards = range(s.size).map((seat) => g.board(s, seat));
    for (const [seat, b] of boards.entries()) {
      if (!b.choices.length) {
        waiting.add(seat);
        continue;
      }
      const other = pairs.get(b.prompt);
      if (other === undefined) pairs.set(b.prompt, seat);
      else {
        g.choose(s, seat, other, round);
        g.choose(s, other, seat, round);
      }
    }
  }
  expect(waiting.size).toBe(5);
  expect(s.score).toBe(100);
});
it("does not count crossing star paths as perfect", () => {
  const g = rules[16];
  const score = (path: number[]) => {
    const s = fresh(1, 7);
    const first = g
      .board(s, 0)
      .choices.findIndex((_, i) => !g.board(s, 0).disabled!.includes(i));
    for (const offset of path) g.choose(s, 0, (first + offset) % 6, 0);
    return s.score;
  };
  expect(score([0, 1, 2, 3, 4, 5])).toBe(5);
  expect(score([0, 2, 1, 3, 4, 5])).toBeLessThan(5);
});
it("exposes only one valid sentence for each set of stated conditions", () => {
  const g = rules[25],
    s = fresh(3, 5);
  for (const i of range(10)) {
    const b = g.board(s, i % 3);
    const [length, adverb, verb] = b
      .hint!.match(/(\d+)글자.*· (\S+) 포함 · (\S+)로 끝나요/)!
      .slice(1);
    const subjects = b.choices.filter(
      (subject) =>
        (subject + adverb + verb).replaceAll(" ", "").length === Number(length),
    );
    expect(subjects).toHaveLength(1);
    for (const [j, word] of [subjects[0], adverb, verb].entries()) {
      const seat = (i + j) % 3;
      g.choose(s, seat, g.board(s, seat).choices.indexOf(word), 0);
    }
  }
  expect(s.score).toBe(10);
});
