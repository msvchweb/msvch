import type { AvatarColor, Direction } from "../../../shared/showcase/protocol";

export const SCHOOL_ART = {
  room: "/assets/showcase-school/winter-church.webp",
  booth: "/assets/showcase-school/crt-desk.png",
  avatars: "/assets/showcase-school/avatars-expanded.png",
  pastor: "/assets/showcase-school/pastor.png",
} as const;

export const AVATAR_FRAME = { width: 48, height: 64 };
export const GUIDE_OUTFIT = 6;
const WALK_FRAMES = [1, 0, 2, 0];
const DIRECTION_ROW = { down: 0, left: 1, right: 1, up: 2 };

export function getAvatarFrame(outfit: number, direction: Direction, moving: boolean, time: number) {
  const step = moving ? WALK_FRAMES[Math.floor(time / 125) % WALK_FRAMES.length] : 0;
  return outfit * 9 + DIRECTION_ROW[direction] * 3 + step;
}

// Each outfit has three direction rows, each with idle and two walking poses.
export const AVATAR_OUTFIT: Record<AvatarColor, number> = {
  mint: 0,
  coral: 2,
  blue: 0,
  gold: 1,
  lavender: 1,
  rose: 2,
  plum: 3,
  teal: 4,
  cranberry: 5,
};
