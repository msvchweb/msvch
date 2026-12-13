import { expect, it } from "vitest";
import { canMoveTo } from "../../../shared/showcase/map";
import { getGuidePose } from "./guide-walk";

it("wanders through both sides of the room and never crosses a desk or jumps between routes", () => {
  const start = Date.UTC(2026, 10, 29);
  const positions = Array.from({ length: 12_001 }, (_, index) =>
    getGuidePose(start + index * 100),
  );
  for (let index = 1; index < positions.length; index++) {
    const previous = positions[index - 1];
    const current = positions[index];
    expect(canMoveTo(previous, current)).toBe(true);
    expect(Math.hypot(current.x - previous.x, current.y - previous.y)).toBeLessThan(7);
  }
  expect(positions.some(({ x }) => x < 200)).toBe(true);
  expect(positions.some(({ x }) => x > 1100)).toBe(true);
  expect(positions.some(({ y }) => y < 300)).toBe(true);
  expect(positions.some(({ moving }) => !moving)).toBe(true);
  expect(new Set(positions.map(({ direction }) => direction)).size).toBe(4);
});
