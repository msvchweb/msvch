import type { AvatarColor } from "../../../shared/showcase/protocol";

export const SCHOOL_ART = {
  room: "/assets/showcase-school/winter-church.webp",
  booth: "/assets/showcase-school/crt-desk.png",
  avatars: "/assets/showcase-school/avatars.png",
} as const;

export const AVATAR_FRAME = { width: 48, height: 64 };

// Each outfit has three direction rows, each with idle and two walking poses.
export const AVATAR_OUTFIT: Record<AvatarColor, number> = {
  mint: 0,
  coral: 2,
  blue: 0,
  gold: 1,
  lavender: 1,
  rose: 2,
};
