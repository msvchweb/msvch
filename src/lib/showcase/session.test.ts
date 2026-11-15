// @vitest-environment node
import { afterEach, expect, it, vi } from "vitest";
import {
  createGuestCookie,
  verifyGuestCookie,
  issueRoomTicket,
} from "./session";
import { verifyToken } from "../../../shared/showcase/crypto";
vi.stubEnv(
  "SHOWCASE_SESSION_SECRET",
  "session-test-key-with-at-least-thirty-two-characters",
);
vi.stubEnv(
  "SHOWCASE_TICKET_SECRET",
  "room-test-key-with-at-least-thirty-two-characters",
);
afterEach(() => vi.useRealTimers());
it("preserves visitor identity when a nickname changes and expires signed cookies", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-11-14T12:00:00Z"));
  const first = await createGuestCookie({ nickname: "첫 이름", color: "mint" });
  const guest = await verifyGuestCookie(first);
  expect(guest?.nickname).toBe("첫 이름");
  const changed = await createGuestCookie(
    { nickname: "새 이름", color: "blue" },
    guest!,
  );
  expect((await verifyGuestCookie(changed))?.visitorId).toBe(guest?.visitorId);
  expect(await verifyGuestCookie(changed + "x")).toBeNull();
  vi.advanceTimersByTime(30 * 86400000 + 1);
  expect(await verifyGuestCookie(changed)).toBeNull();
});
it("issues a short-lived room ticket without administrative authority", async () => {
  const cookie = await createGuestCookie({ nickname: "관람객", color: "mint" });
  const token = await issueRoomTicket((await verifyGuestCookie(cookie))!);
  const claim = await verifyToken(
    token,
    process.env.SHOWCASE_TICKET_SECRET!,
    "room",
  );
  expect(claim).toMatchObject({
    roomId: "showcase-2026:main",
    protocolVersion: 1,
  });
  expect(claim).not.toHaveProperty("admin");
  expect(Number(claim?.exp) - Date.now()).toBeLessThanOrEqual(60000);
});
