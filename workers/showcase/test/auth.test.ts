import { env } from "cloudflare:workers";
import { expect, it } from "vitest";
import worker from "../src/index";
import { signToken, hash } from "../../../shared/showcase/crypto";
import type { Env } from "../src/env";
import { authenticateRoom } from "../src/auth";
import { ROOM_ID } from "../../../shared/showcase/protocol";
const bindings = env as Env;
it.each(["origin", "expired", "room", "signature"])(
  "rejects an invalid room admission: %s",
  async (invalid) => {
    const token = await signToken(
      {
        aud: "room",
        exp: Date.now() + (invalid === "expired" ? -1000 : 60000),
        roomId: invalid === "room" ? "other-room" : ROOM_ID,
        protocolVersion: 1,
        guest: {
          visitorId: crypto.randomUUID(),
          nickname: "손님",
          color: "mint",
          expiresAt: Date.now() + 60000,
        },
      },
      invalid === "signature"
        ? "wrong-key-of-at-least-thirty-two-characters"
        : bindings.SHOWCASE_TICKET_SECRET,
    );
    const request = new Request(`https://showcase.test/room?ticket=${token}`, {
      headers: {
        Origin:
          invalid === "origin"
            ? "https://untrusted.example"
            : "http://localhost:3100",
      },
    });
    await expect(authenticateRoom(request, bindings)).rejects.toMatchObject({
      status: invalid === "origin" ? 403 : 401,
    });
  },
);
it("rejects unauthenticated internal API calls", async () => {
  expect(
    (
      await worker.fetch(
        new Request("https://showcase.test/projects"),
        bindings,
      )
    ).status,
  ).toBe(401);
});
it("rejects a guest signing an admin operation and tampered request bodies", async () => {
  const actor = {
    kind: "guest",
    guest: {
      visitorId: crypto.randomUUID(),
      nickname: "손님",
      color: "mint",
      expiresAt: Date.now() + 60000,
    },
    ipHash: "0123456789abcdef0123456789abcdef",
  };
  const token = await signToken(
    {
      aud: "service",
      exp: Date.now() + 60000,
      method: "GET",
      path: "/admin/projects",
      bodyHash: await hash(""),
      actor,
    },
    bindings.SHOWCASE_SERVICE_SECRET,
  );
  expect(
    (
      await worker.fetch(
        new Request("https://showcase.test/admin/projects", {
          headers: { authorization: `Bearer ${token}` },
        }),
        bindings,
      )
    ).status,
  ).toBe(403);
  const bad = await signToken(
    {
      aud: "service",
      exp: Date.now() + 60000,
      method: "POST",
      path: "/limits",
      bodyHash: await hash("{}"),
      actor,
    },
    bindings.SHOWCASE_SERVICE_SECRET,
  );
  expect(
    (
      await worker.fetch(
        new Request("https://showcase.test/limits", {
          method: "POST",
          headers: { authorization: `Bearer ${bad}` },
          body: "changed",
        }),
        bindings,
      )
    ).status,
  ).toBe(401);
});
