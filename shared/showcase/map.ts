export const WORLD = { width: 1280, height: 960, speed: 160, radius: 12 };
export const spawnPosition = { x: 640, y: 858 };
export const BOOTH_FOOTPRINT = { width: 164, height: 136 };
export const BOOTHS = [
  { number: 1, x: 240, y: 315, exhibitor: "이양재 목사" },
  { number: 2, x: 640, y: 315, exhibitor: "김재락 장로" },
  { number: 3, x: 1040, y: 315, exhibitor: "하수미 권사" },
  { number: 4, x: 160, y: 640, exhibitor: "박영호 집사" },
  { number: 5, x: 480, y: 640, exhibitor: "백진희 집사" },
  { number: 6, x: 800, y: 640, exhibitor: "이하나 자매" },
  { number: 7, x: 1120, y: 640, exhibitor: "천현경 자매" },
];
export interface Position {
  x: number;
  y: number;
}
export function isWalkable(p: Position): boolean {
  const r = WORLD.radius;
  // The window wall tapers toward the bottom of the painted floor.
  const floorTop = 194;
  const floorLeft = Math.max(18, 139 - (p.y - floorTop) * 0.29);
  return (
    Number.isFinite(p.x) &&
    Number.isFinite(p.y) &&
    p.x >= floorLeft + r &&
    p.y >= floorTop + r &&
    p.x <= WORLD.width - 18 - r &&
    p.y <= 908 - r &&
    !BOOTHS.some(
      (b) =>
        Math.abs(p.x - b.x) < BOOTH_FOOTPRINT.width / 2 + r &&
        Math.abs(p.y - b.y) < BOOTH_FOOTPRINT.height / 2 + r,
    )
  );
}
export function canMoveTo(from: Position, to: Position): boolean {
  if (!isWalkable(to) || !isWalkable(from)) return false;
  const distance = Math.hypot(to.x - from.x, to.y - from.y);
  const steps = Math.max(1, Math.ceil(distance / 8));
  for (let i = 1; i <= steps; i++)
    if (
      !isWalkable({
        x: from.x + ((to.x - from.x) * i) / steps,
        y: from.y + ((to.y - from.y) * i) / steps,
      })
    )
      return false;
  return true;
}
