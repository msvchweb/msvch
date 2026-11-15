import "server-only";
import {
  GuestInputSchema,
  GuestSessionSchema,
} from "../../../shared/showcase/schemas";
import { ROOM_ID, type GuestSession } from "../../../shared/showcase/protocol";
import { signToken, verifyToken } from "../../../shared/showcase/crypto";
export const GUEST_COOKIE = "showcase_guest";
export const GUEST_MAX_AGE = 30 * 86400;
export async function createGuestCookie(
  input: unknown,
  previous?: GuestSession,
): Promise<string> {
  const profile = GuestInputSchema.parse(input);
  const guest: GuestSession = {
    ...profile,
    visitorId: previous?.visitorId ?? crypto.randomUUID(),
    expiresAt: Date.now() + GUEST_MAX_AGE * 1000,
  };
  return signToken(
    { aud: "session", exp: guest.expiresAt, guest },
    process.env.SHOWCASE_SESSION_SECRET ?? "",
  );
}
export async function verifyGuestCookie(
  value: string,
): Promise<GuestSession | null> {
  const result = await verifyToken(
    value,
    process.env.SHOWCASE_SESSION_SECRET ?? "",
    "session",
  );
  const guest = GuestSessionSchema.safeParse(result?.guest);
  return guest.success && guest.data.expiresAt > Date.now() ? guest.data : null;
}
export function issueRoomTicket(guest: GuestSession): Promise<string> {
  return signToken(
    {
      aud: "room",
      exp: Date.now() + 60000,
      roomId: ROOM_ID,
      protocolVersion: 1,
      guest,
    },
    process.env.SHOWCASE_TICKET_SECRET ?? "",
  );
}
