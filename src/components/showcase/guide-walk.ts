import type { Position } from "../../../shared/showcase/map";
import type { Direction } from "../../../shared/showcase/protocol";

export const GUIDE_WALK_INTERVAL = 45_000;
const PAUSE = 850;
const ENTRANCE_Y = 865;
const CENTER_AISLE = { x: 640, y: ENTRANCE_Y };

// Start and finish each route in the entrance aisle so route changes stay continuous.
const routes: Position[][] = [
  [
    { x: 360, y: ENTRANCE_Y },
    { x: 130, y: ENTRANCE_Y },
    { x: 360, y: ENTRANCE_Y },
    { x: 360, y: 510 },
    { x: 930, y: 510 },
    { x: 930, y: ENTRANCE_Y },
  ],
  [
    { x: 930, y: ENTRANCE_Y },
    { x: 1150, y: ENTRANCE_Y },
    { x: 930, y: ENTRANCE_Y },
    { x: 930, y: 510 },
    { x: 360, y: 510 },
    { x: 360, y: ENTRANCE_Y },
  ],
  [
    { x: 360, y: ENTRANCE_Y },
    { x: 360, y: 220 },
    { x: 930, y: 220 },
    { x: 930, y: ENTRANCE_Y },
  ],
  [
    { x: 930, y: ENTRANCE_Y },
    { x: 930, y: 510 },
    { x: 1150, y: 510 },
    { x: 930, y: 510 },
    { x: 360, y: 510 },
    { x: 360, y: ENTRANCE_Y },
  ],
];

function directionBetween(from: Position, to: Position): Direction {
  if (from.x !== to.x) return to.x > from.x ? "right" : "left";
  return to.y > from.y ? "down" : "up";
}

const walks = [...routes, ...routes.map((route) => [...route].reverse())].map((route) => {
  const stops = [...route, CENTER_AISLE];
  const legs = stops.map((to, index) => {
    const from = stops[index - 1] ?? CENTER_AISLE;
    return { from, to, distance: Math.hypot(to.x - from.x, to.y - from.y) };
  });
  const totalDistance = legs.reduce((sum, leg) => sum + leg.distance, 0);
  const movingTime = GUIDE_WALK_INTERVAL - PAUSE * legs.length;
  let elapsed = 0;
  return legs.map(({ from, to, distance }) => {
    const start = elapsed;
    const duration = (movingTime * distance) / totalDistance;
    elapsed += duration + PAUSE;
    return { from, to, start, duration, end: elapsed, direction: directionBetween(from, to) };
  });
});

export function getGuidePose(now: number) {
  // Choose routes from wall time so NPC movement needs no room messages.
  const interval = Math.floor(now / GUIDE_WALK_INTERVAL);
  const seed = Math.imul(interval ^ (interval >>> 16), 0x45d9f3b);
  const walk = walks[(seed >>> 16) % walks.length];
  const elapsed = now - interval * GUIDE_WALK_INTERVAL;
  const leg = walk.find(({ end }) => elapsed < end) ?? walk[walk.length - 1];
  const progress = Math.min(1, (elapsed - leg.start) / leg.duration);
  return {
    x: leg.from.x + (leg.to.x - leg.from.x) * progress,
    y: leg.from.y + (leg.to.y - leg.from.y) * progress,
    direction: leg.direction,
    moving: progress < 1,
  };
}
