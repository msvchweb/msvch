// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  GuestInputSchema,
  ClientMessageSchema,
  ProjectInputSchema,
} from "./schemas";
import { canMoveTo, spawnPosition } from "./map";
import { signToken, verifyToken } from "./crypto";

describe("exhibition trust boundaries", () => {
  it("normalizes a nickname and rejects control characters or an oversized message", () => {
    expect(
      GuestInputSchema.parse({ nickname: "  관람객  ", color: "mint" })
        .nickname,
    ).toBe("관람객");
    expect(
      GuestInputSchema.safeParse({ nickname: "이름\u0000", color: "mint" })
        .success,
    ).toBe(false);
    expect(
      ClientMessageSchema.safeParse({
        type: "chat.send",
        clientMessageId: crypto.randomUUID(),
        body: "가".repeat(201),
      }).success,
    ).toBe(false);
  });
  it("rejects invented senders and non-finite movement", () => {
    expect(
      ClientMessageSchema.safeParse({
        type: "move",
        seq: 1,
        x: NaN,
        y: 100,
        direction: "down",
        moving: true,
      }).success,
    ).toBe(false);
    expect(
      ClientMessageSchema.safeParse({
        type: "chat.send",
        clientMessageId: crypto.randomUUID(),
        body: "안녕",
        visitorId: "someone-else",
      }).success,
    ).toBe(false);
  });
  it("rejects unsafe app URLs and assets belonging to a different area", () => {
    const project = {
      slug: "my-app",
      boothNumber: 1,
      title: "작품",
      authorName: "작가",
      summary: "소개",
      description: "설명",
      appUrl: "javascript:alert(1)",
      thumbnailKey: "gallery/a.jpg",
      presentationKey: "",
      presentationUrl: "",
      isPublished: false,
    };
    expect(ProjectInputSchema.safeParse(project).success).toBe(false);
    expect(
      ProjectInputSchema.safeParse({
        ...project,
        appUrl: "https://example.com",
        thumbnailKey: "",
      }).success,
    ).toBe(true);
  });
  it("blocks walking through a booth or outside the map", () => {
    expect(
      canMoveTo(spawnPosition, { x: spawnPosition.x + 10, y: spawnPosition.y }),
    ).toBe(true);
    expect(canMoveTo(spawnPosition, { x: -1, y: 200 })).toBe(false);
    expect(canMoveTo({ x: 240, y: 218 }, { x: 240, y: 414 })).toBe(false);
  });
  it("rejects modified, expired and wrong-purpose tokens", async () => {
    const key = "test-secret-that-is-at-least-thirty-two-characters";
    const token = await signToken(
      { aud: "room", exp: 2000, visitorId: "v1" },
      key,
    );
    expect(await verifyToken(token, key, "room", 1000)).toMatchObject({
      visitorId: "v1",
    });
    expect(await verifyToken(token + "x", key, "room", 1000)).toBeNull();
    expect(await verifyToken(token, key, "room", 2000)).toBeNull();
    expect(await verifyToken(token, key, "session", 1000)).toBeNull();
  });
});
