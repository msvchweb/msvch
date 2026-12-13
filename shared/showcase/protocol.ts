export const PROTOCOL_VERSION = 1;
export const ROOM_ID = "showcase-2026:main";
export const COLORS = {
  mint: "#64c4a4",
  coral: "#ed957d",
  blue: "#80afd3",
  gold: "#e2bc65",
  lavender: "#b6a0d7",
  rose: "#d88fae",
  plum: "#a88ab5",
  teal: "#63aaa7",
  cranberry: "#d68b9b",
} as const;
export type AvatarColor = keyof typeof COLORS;
export type Direction = "up" | "down" | "left" | "right";
export const REACTIONS = {
  applause: "👏",
  heart: "❤️",
  idea: "💡",
  rocket: "🚀",
} as const;
export type ReactionKind = keyof typeof REACTIONS;
export interface GuestSession {
  visitorId: string;
  nickname: string;
  color: AvatarColor;
  expiresAt: number;
}
export type Actor =
  | { kind: "public" }
  | { kind: "system"; ipHash: string }
  | { kind: "guest"; guest: GuestSession; ipHash: string }
  | { kind: "admin"; userId: string };
export interface PlayerState {
  id: string;
  connectionId: string;
  nickname: string;
  color: AvatarColor;
  x: number;
  y: number;
  direction: Direction;
  moving: boolean;
  seq: number;
}
export interface ChatMessage {
  id: string;
  clientMessageId: string;
  senderId: string;
  nickname: string;
  body: string;
  createdAt: number;
}
export type ClientMessage =
  | {
      type: "move";
      seq: number;
      x: number;
      y: number;
      direction: Direction;
      moving: boolean;
    }
  | { type: "chat.send"; clientMessageId: string; body: string };
export type ServerMessage =
  | {
      type: "room.snapshot";
      selfId: string;
      players: PlayerState[];
      recentChat: ChatMessage[];
      serverTime: number;
      protocolVersion: number;
    }
  | { type: "players.patch"; players: PlayerState[]; removed: string[] }
  | { type: "chat.message"; message: ChatMessage; announcement?: true }
  | { type: "chat.ack"; id: string; clientMessageId: string }
  | { type: "chat.removed"; id: string }
  | {
      type: "error";
      code: string;
      message: string;
      retryAfter?: number;
      clientMessageId?: string;
    };
export interface ProjectInput {
  slug: string;
  boothNumber: number;
  title: string;
  authorName: string;
  summary: string;
  description: string;
  appUrl: string;
  thumbnailKey: string;
  presentationKey: string;
  presentationUrl: string;
  isPublished: boolean;
}
export interface ProjectDetail extends ProjectInput {
  id: string;
  createdAt: number;
  updatedAt: number;
}
export type ProjectSummary = ProjectDetail;
export interface PublicComment {
  id: string;
  projectId: string;
  nickname: string;
  body: string;
  createdAt: number;
  isHidden?: boolean;
}
export interface CommentPage {
  items: PublicComment[];
  nextCursor: string | null;
}
export interface ReactionSummary {
  counts: Record<ReactionKind, number>;
  selected: ReactionKind[];
}
export interface ShowcaseSettings {
  eventId: string;
  realtimeEnabled: boolean;
}
export interface RoomStatus {
  players: (PlayerState & { mutedUntil: number })[];
  recentChat: ChatMessage[];
  enabled: boolean;
}
export type ModerationInput = {
  action:
    | "comment.hide"
    | "comment.restore"
    | "chat.hide"
    | "player.mute"
    | "player.unmute";
  id: string;
};
export function assetUrl(key: string): string {
  return `/cdn/${key.split("/").map(encodeURIComponent).join("/")}`;
}
