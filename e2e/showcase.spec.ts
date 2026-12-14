import { expect, test, type Page, type WebSocketRoute } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";
import { hash, signToken, verifyToken } from "../shared/showcase/crypto";
import { GUIDE_ANNOUNCEMENTS, SHOWCASE_GUIDE, SHOWCASE_PASTOR, type GuideChatContext } from "../shared/showcase/guide";
import { BOOTH_FOOTPRINT, BOOTHS, WORLD } from "../shared/showcase/map";
import type { Actor, ChatMessage, ServerMessage } from "../shared/showcase/protocol";
import { GuestSessionSchema } from "../shared/showcase/schemas";
import { getGuidePose, GUIDE_WALK_INTERVAL } from "../src/components/showcase/guide-walk";
const config = dotenv.parse(
  fs.readFileSync(path.join(process.cwd(), ".env.local")),
);
test.skip(
  process.env.SHOWCASE_E2E !== "1",
  "Opt in to local-only exhibition integration tests with SHOWCASE_E2E=1.",
);
async function callWorker<T>(
  method: string,
  route: string,
  input?: unknown,
  actor: Actor = { kind: "admin", userId: "42c023e4-c6de-4cda-b7cf-cb01f1bd02fd" },
): Promise<T> {
  const origin = new URL(config.SHOWCASE_WORKER_URL);
  if (!["127.0.0.1", "localhost"].includes(origin.hostname))
    throw new Error("E2E fixtures must only target a local Worker");
  const body = input ? JSON.stringify(input) : "";
  const token = await signToken(
    {
      aud: "service",
      exp: Date.now() + 60000,
      method,
      path: route,
      bodyHash: await hash(body),
      actor,
    },
    config.SHOWCASE_SERVICE_SECRET,
  );
  const response = await fetch(new URL(route, origin), {
    method,
    headers: {
      authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    ...(body ? { body } : {}),
  });
  expect(response.ok).toBeTruthy();
  return response.json() as Promise<T>;
}
test.beforeAll(async () => {
  const projects = await callWorker<Array<{ slug: string; id: string }>>("GET", "/admin/projects");
  const existing = projects.find(
    (p: { slug: string }) => p.slug === "local-demo",
  );
  await callWorker(
    existing ? "PATCH" : "POST",
    existing ? `/admin/projects/${existing.id}` : "/admin/projects",
    {
      slug: "local-demo",
      boothNumber: 1,
      title: "테스트용 작품",
      authorName: "로컬 검증",
      summary: "브라우저 흐름을 확인하기 위한 로컬 전용 작품",
      description: "이 데이터는 서비스에 게시되지 않는 개발 검증용 자료입니다.",
      appUrl: "https://example.com",
      thumbnailKey: "",
      presentationKey: "",
      presentationUrl: "",
      isPublished: true,
    },
  );
});
async function enter(page: Page, name: string, screenshot?: string, color?: string) {
  await page.goto("/ai-course/showcase");
  if (screenshot) await page.screenshot({ path: screenshot, fullPage: true });
  await page.getByRole("button", { name: "전시장 입장", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("어떤 이름으로 만날까요?").fill(name);
  if (color) await dialog.getByRole("button", { name: color, exact: true }).click();
  await dialog
    .getByRole("button", { name: "전시장 입장", exact: true })
    .click();
  await expect(page.getByText(/명 함께 관람 중/)).toBeVisible();
  const canvas = page.getByRole("region", { name: "전시장 조작 화면" }).locator("canvas");
  await expect(canvas).toHaveCount(1);
  await expect(canvas).toBeVisible();
}

async function startInFrontOfBooth(page: Page, y: number) {
  await page.route("**/api/showcase/ticket", async (route) => {
    const response = await route.fetch();
    const ticket = await response.json();
    const url = new URL(ticket.url);
    url.searchParams.set("x", "240");
    url.searchParams.set("y", String(y));
    await route.fulfill({ response, json: { ...ticket, url: url.href } });
  });
}

async function whileHolding(page: Page, key: string, check: () => Promise<void>) {
  await page.keyboard.down(key);
  try {
    await check();
  } finally {
    await page.keyboard.up(key);
  }
}

test("switches between desktop movement and chat with Enter without a mouse", async ({ browser }) => {
  const page = await browser.newPage();
  let position: { x: number; moving: boolean } | undefined;
  page.on("websocket", (socket) => socket.on("framesent", ({ payload }) => {
    if (!String(payload).startsWith("{")) return;
    const message = JSON.parse(String(payload));
    if (message.type === "move") position = message;
  }));
  try {
    await enter(page, "키보드 관람객");
    const world = page.getByRole("region", { name: "전시장 조작 화면" });
    const chat = page.getByLabel("전체 채팅 메시지");
    await whileHolding(page, "ArrowRight", async () => {
      await expect.poll(() => position?.x ?? 0).toBeGreaterThan(655);
      await page.keyboard.press("Enter");
      await expect(chat).toBeFocused();
      await expect.poll(() => position?.moving).toBe(false);
    });

    const text = `전시 잘 보고 갑니다. ${Date.now()}`;
    await chat.fill(text);
    await whileHolding(page, "Enter", async () => {
      await expect(world).toBeFocused();
      // A repeated keydown from the same press must not reopen the chat.
      await page.keyboard.down("Enter");
      await expect(world).toBeFocused();
    });
    await expect(page.getByRole("log").getByText(text, { exact: true })).toBeVisible();
    await expect(chat).toHaveValue("");

    const before = position!.x;
    await whileHolding(page, "ArrowRight", () =>
      expect.poll(() => position?.x ?? 0).toBeGreaterThan(before + 12),
    );
    await page.keyboard.press("Enter");
    await expect(chat).toBeFocused();
  } finally {
    await page.close();
  }
});

test("two browsers see movement, exchange chat, and persist feedback", async ({
  browser,
}, testInfo) => {
  const contextA = await browser.newContext();
  const contextB = await browser.newContext();
  const a = await contextA.newPage(),
    b = await contextB.newPage();
  const snapshots: {
    type: string;
    selfId?: string;
    players?: { id: string; x: number }[];
  }[] = [];
  const updates: typeof snapshots = [];
  a.on("websocket", (ws) =>
    ws.on("framereceived", (frame) => {
      try {
        snapshots.push(JSON.parse(String(frame.payload)));
      } catch {}
    }),
  );
  b.on("websocket", (ws) =>
    ws.on("framereceived", (frame) => {
      try {
        updates.push(JSON.parse(String(frame.payload)));
      } catch {}
    }),
  );
  const consoleErrors: string[] = [];
  a.on("pageerror", (e) => consoleErrors.push(e.message));
  b.on("pageerror", (e) => consoleErrors.push(e.message));
  try {
    await enter(a, "관람객 하나", testInfo.outputPath("entrance.png"));
    await enter(b, "관람객 둘", undefined, "노랑 캐릭터");
    await expect(a.getByText("2명 함께 관람 중")).toBeVisible();
    await expect(b.getByText("2명 함께 관람 중")).toBeVisible();
    const selfId = snapshots.find(
      (frame) => frame.type === "room.snapshot",
    )!.selfId;
    const peerId = updates.find((frame) => frame.type === "room.snapshot")!.selfId;
    function observedX(frames: typeof snapshots, id?: string) {
      return Math.max(
        0,
        ...frames.flatMap((frame) => frame.players ?? []).filter((p) => p.id === id).map((p) => p.x),
      );
    }
    async function walkRight(page: Page, frames: typeof snapshots, id: string | undefined, beyond: number) {
      await page.bringToFront();
      await page.keyboard.down("ArrowRight");
      try {
        await expect.poll(() => observedX(frames, id), { timeout: 10000 }).toBeGreaterThan(beyond);
      } finally {
        await page.keyboard.up("ArrowRight");
      }
    }
    await walkRight(a, updates, selfId, 680);
    const canvas = a.locator("canvas");
    await canvas.screenshot({ path: testInfo.outputPath("desktop-world.png") });
    const greeting = `함께 보는 전시회, 반가워요! ${Date.now()}`;
    const aChat = a.getByLabel("전체 채팅 메시지");
    await aChat.fill(greeting);
    await aChat.press("Enter");
    await expect(a.getByRole("region", { name: "전시장 조작 화면" })).toBeFocused();
    await expect(b.getByRole("log").getByText(greeting)).toBeVisible();
    await expect(aChat).toHaveValue("");
    await walkRight(a, updates, selfId, observedX(updates, selfId) + 24);

    const reply = `저도 구경 중입니다! ${Date.now()}`;
    await b.getByLabel("전체 채팅 메시지").fill(reply);
    await b.getByRole("button", { name: "보내기", exact: true }).click();
    await expect(b.getByRole("region", { name: "전시장 조작 화면" })).toBeFocused();
    await expect(a.getByRole("log").getByText(reply)).toBeVisible();
    await walkRight(b, snapshots, peerId, observedX(snapshots, peerId) + 24);
    const box = await canvas.boundingBox();
    if (!box) throw new Error("Missing exhibition canvas");
    const zoom = Math.min(box.width / WORLD.width, box.height / WORLD.height);
    await canvas.click({
      position: {
        x: box.width / 2 + (BOOTHS[0].x - WORLD.width / 2) * zoom,
        y: box.height / 2 + (BOOTHS[0].y - 70 - WORLD.height / 2) * zoom,
      },
    });
    await a.getByRole("button", { name: "방명록" }).click();
    const feedback = `로컬 검증 응원 ${Date.now()}`;
    await a.getByLabel("작품에 남길 댓글").fill(feedback);
    await a.getByRole("button", { name: "댓글 남기기" }).click();
    await expect(
      a.getByRole("dialog").getByText(feedback, { exact: true }),
    ).toBeVisible();
    await a.getByRole("button", { name: /하트/ }).click();
    await expect(a.getByRole("button", { name: /하트/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(a).toHaveURL(/\/ai-course\/showcase$/);
    await a.getByRole("dialog", { name: "테스트용 작품 방명록" }).getByRole("button", { name: "닫기" }).click();
    await expect(a.getByRole("region", { name: "전시장 조작 화면" })).toBeFocused();
    await expect(a.getByText("2명 함께 관람 중")).toBeVisible();
    await a.goto("/ai-course/showcase/local-demo");
    await expect(a.getByText(feedback, { exact: true })).toBeVisible();
    await expect(a.getByRole("button", { name: /하트/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(a.getByRole("link", { name: "웹앱 열기" })).toHaveAttribute(
      "target",
      "_blank",
    );
    await expect(a.getByRole("link", { name: "작품 상세 페이지" })).toHaveCount(0);
    await a.screenshot({
      path: testInfo.outputPath("project-detail.png"),
      fullPage: true,
    });
    expect(consoleErrors).toEqual([]);
  } finally {
    await contextA.close();
    await contextB.close();
  }
});
test("updates a visitor name and avatar in the room and preserves their position", async ({ browser }) => {
  const [contextA, contextB] = await Promise.all([browser.newContext(), browser.newContext()]);
  const [a, b] = await Promise.all([contextA.newPage(), contextB.newPage()]);
  const snapshots: Array<{ selfId: string; players: Array<{ id: string; nickname: string; color: string; x: number; y: number }> }> = [];
  const peerProfiles: Array<{ nickname: string; color: string }> = [];
  let lastMove: { x: number; y: number; moving: boolean } | undefined;
  a.on("websocket", (socket) => {
    socket.on("framereceived", (frame) => {
      if (!String(frame.payload).startsWith("{")) return;
      const message = JSON.parse(String(frame.payload));
      if (message.type === "room.snapshot") snapshots.push(message);
    });
    socket.on("framesent", (frame) => {
      if (!String(frame.payload).startsWith("{")) return;
      const message = JSON.parse(String(frame.payload));
      if (message.type === "move") lastMove = message;
    });
  });
  b.on("websocket", (socket) => socket.on("framereceived", (frame) => {
    if (!String(frame.payload).startsWith("{")) return;
    const message = JSON.parse(String(frame.payload));
    if (message.type === "players.patch")
      peerProfiles.push(...message.players);
  }));
  try {
    const legacySession = await a.request.post("/api/showcase/session", {
      headers: { Origin: "http://localhost:3100" },
      data: { nickname: "처음 이름", color: "lavender" },
    });
    expect(legacySession.ok()).toBe(true);
    await a.goto("/ai-course/showcase");
    await a.getByRole("button", { name: "전시장 입장", exact: true }).click();
    await expect(a.getByText(/명 함께 관람 중/)).toBeVisible();
    await enter(b, "함께 보는 사람");
    await a.bringToFront();
    await whileHolding(a, "ArrowRight", () => expect.poll(() => lastMove?.x ?? 0).toBeGreaterThan(680));
    await expect.poll(() => lastMove?.moving).toBe(false);
    const before = lastMove!;
    await a.getByRole("button", { name: "내 캐릭터", exact: true }).click();
    const rename = a.getByRole("dialog", { name: "이름·캐릭터 변경" });
    const choices = rename.getByRole("group", { name: "나의 캐릭터" }).getByRole("button");
    await expect(choices).toHaveCount(6);
    expect(await choices.evaluateAll((buttons) => buttons.map((button) => button.getAttribute("aria-label"))))
      .toEqual(["민트 캐릭터", "코랄 캐릭터", "노랑 캐릭터", "보라색 여성 캐릭터", "청록색 여성 캐릭터", "진분홍 여성 캐릭터"]);
    const input = rename.getByLabel("새 이름");
    await expect(input).toHaveValue("처음 이름");
    await input.fill("바꾼 이름");
    await expect(rename.getByRole("button", { name: "노랑 캐릭터" })).toHaveAttribute("aria-pressed", "true");
    await rename.getByRole("button", { name: "진분홍 여성 캐릭터" }).click();
    await rename.getByRole("button", { name: "저장" }).click();
    await expect(rename).toHaveCount(0);
    await expect(a.getByRole("region", { name: "전시장 조작 화면" })).toBeFocused();
    const renamedPlayer = () => snapshots.at(-1)?.players.find((p) => p.id === snapshots.at(-1)?.selfId);
    await expect.poll(() => renamedPlayer()?.nickname).toBe("바꾼 이름");
    expect(renamedPlayer()).toMatchObject({ color: "cranberry", x: before.x, y: before.y });
    await expect.poll(() => peerProfiles).toContainEqual(expect.objectContaining({
      nickname: "바꾼 이름",
      color: "cranberry",
    }));
    const session = await a.request.get("/api/showcase/session");
    expect(await session.json()).toEqual({ nickname: "바꾼 이름", color: "cranberry" });
    const chat = a.getByLabel("전체 채팅 메시지");
    const message = `새 이름으로 함께 관람하고 있어요. ${Date.now()}`;
    await chat.fill(message);
    await chat.press("Enter");
    const received = b.getByRole("log").getByText(message, { exact: true });
    await expect(received.locator("..").getByText("바꾼 이름", { exact: true })).toBeVisible();
  } finally {
    await Promise.all([contextA.close(), contextB.close()]);
  }
});

test("mobile layout supports entry and chat, and a second tab replaces the first", async ({
  browser,
}, testInfo) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  try {
    const a = await context.newPage();
    const moves: number[] = [];
    a.on("websocket", (ws) =>
      ws.on("framesent", (frame) => {
        try {
          const value = JSON.parse(String(frame.payload));
          if (value.type === "move") moves.push(value.x);
        } catch {}
      }),
    );
    await enter(a, "모바일 관람객");
    // The development indicator otherwise covers the bottom-left chat control.
    await a.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
    const input = a.getByLabel("전체 채팅 메시지");
    await expect(input).toBeInViewport();
    await expect(a.getByRole("region", { name: "카카오톡 브라우저 안내" })).toHaveCount(0);
    await expect(a.getByText(/WASD/)).toBeHidden();
    const history = a.getByRole("button", { name: "대화 내역" });
    await expect(history).toHaveAttribute("aria-expanded", "false");
    await history.tap();
    await expect(a.getByRole("log")).toBeInViewport();
    await expect(input).toBeInViewport();
    await history.tap();
    await expect(a.getByRole("log")).toBeHidden();
    await expect(a.getByLabel("캐릭터 이동 조이스틱")).toBeVisible();
    const joystick = await a.getByLabel("캐릭터 이동 조이스틱").boundingBox();
    if (!joystick) throw new Error("Missing joystick");
    const x = joystick.x + joystick.width / 2,
      y = joystick.y + joystick.height / 2;
    await a.mouse.move(x, y);
    await a.mouse.down();
    await a.mouse.move(x + 30, y);
    try {
      await expect
        .poll(() => Math.max(0, ...moves), { timeout: 10000 })
        .toBeGreaterThan(655);
    } finally {
      await a.mouse.up();
    }
    await a.screenshot({
      path: testInfo.outputPath("mobile-world.png"),
      timeout: 10000,
    });
    await expect(input).toBeInViewport();
    await a.setViewportSize({ width: 390, height: 480 });
    await expect(input).toBeInViewport();
    const b = await context.newPage();
    await b.goto("/ai-course/showcase");
    await b.getByRole("button", { name: "전시장 입장", exact: true }).click();
    await expect(b.getByText(/명 함께 관람 중/)).toBeVisible();
    await expect(
      a.getByText("다른 탭에서 전시장에 입장했습니다."),
    ).toBeVisible();
  } finally {
    await context.close();
  }
});

for (const speaker of [SHOWCASE_GUIDE, SHOWCASE_PASTOR]) {
  test(`lets a mobile visitor ask ${speaker.name} in shared chat`, async ({ browser }, testInfo) => {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const observer = await browser.newPage();
    try {
      const question = `작품은 어디에 있나요? ${Date.now()}`;
      const answer = `1번 부스에서 테스트용 작품을 보실 수 있어요. ${Date.now()}`;
      await page.route("**/api/showcase/guide-chat", async (route) => {
        const { clientMessageId } = route.request().postDataJSON();
        const cookie = (await page.context().cookies()).find(({ name }) => name === "showcase_guest");
        const token = await verifyToken(cookie?.value ?? "", config.SHOWCASE_SESSION_SECRET, "session");
        const { visitorId } = GuestSessionSchema.parse(token?.guest);
        const actor: Actor = { kind: "system", ipHash: await hash(visitorId) };
        const context = await callWorker<GuideChatContext>(
          "POST", "/guide-chat-context", { visitorId, clientMessageId }, actor,
        );
        expect(context.question).toBe(question);
        expect(context.guideId).toBe(speaker.id);
        await callWorker("POST", "/guide-chat-reply", { questionId: context.questionId, answer }, actor);
        await route.fulfill({ json: { ok: true } });
      });
      if (speaker === SHOWCASE_PASTOR) await startInFrontOfBooth(observer, 540);
      await enter(observer, "함께 보는 관람객");
      if (speaker === SHOWCASE_PASTOR) {
        const world = observer.getByRole("region", { name: "전시장 조작 화면" });
        const input = observer.getByLabel("전체 채팅 메시지");
        await expect(observer.getByRole("button", { name: `${speaker.name}와 대화` })).toBeVisible();
        await world.focus();
        await observer.keyboard.press("e");
        await expect(input).toBeFocused();
        await expect(input).toHaveValue(`${speaker.mention} `);
        await input.fill("");
        await world.focus();
      }
      const routeStart = Math.floor(Date.now() / GUIDE_WALK_INTERVAL) * GUIDE_WALK_INTERVAL;
      await page.clock.setFixedTime(routeStart + 1000);
      if (speaker === SHOWCASE_PASTOR) await startInFrontOfBooth(page, 430);
      await enter(page, "안내원 관람객", undefined, "청록색 여성 캐릭터");
      const session = await page.request.get("/api/showcase/session");
      expect(await session.json()).toMatchObject({ nickname: "안내원 관람객", color: "teal" });

      const actor = page.getByRole("button", { name: `${speaker.name}와 대화` });
      await expect(actor).toBeVisible();
      const initialLeft = await actor.evaluate((button) => button.style.left);
      await page.clock.setFixedTime(routeStart + 2200);
      if (speaker === SHOWCASE_GUIDE) {
        await expect.poll(() => actor.evaluate((button) => button.style.left)).not.toBe(initialLeft);
      } else {
        const preview = page.getByRole("complementary", { name: "작품 미리보기" });
        await expect(preview.getByRole("link", { name: "작품 보기" })).toBeVisible();
        await expect(actor).toBeInViewport();
        await page.screenshot({ path: testInfo.outputPath("pastor-at-first-booth.png") });
      }
      await actor.tap();
      if (speaker === SHOWCASE_PASTOR)
        await expect(page.getByRole("complementary", { name: "작품 미리보기" })).toHaveCount(0);
      const chat = page.getByLabel("전체 채팅 메시지");
      await expect(chat).toBeFocused();
      await expect(chat).toHaveValue(`${speaker.mention} `);
      await chat.fill(`${speaker.mention} ${question}`);
      await page.getByRole("button", { name: "보내기", exact: true }).tap();
      for (const visitor of [page, observer]) {
        const log = visitor.getByRole("log");
        await expect(log.getByText(`${speaker.mention} ${question}`, { exact: true })).toBeVisible();
        const reply = log.getByText(answer, { exact: true });
        await expect(reply).toBeVisible();
        await expect(reply.locator("..").getByText(speaker.name, { exact: true })).toBeVisible();
        if (speaker === SHOWCASE_PASTOR)
          await expect(visitor.locator(`[data-speaker="${speaker.id}"]`)).toHaveText(answer);
      }
      await expect(page.getByRole("region", { name: "전시장 조작 화면" })).toBeFocused();
      await expect(page).toHaveURL(/\/ai-course\/showcase$/);
      await expect(chat).toHaveValue("");
    } finally {
      await Promise.all([page.close(), observer.close()]);
    }
  });
}

for (const mobile of [false, true]) {
  test(`shows a live guide announcement in chat and above the NPC on ${mobile ? "mobile" : "desktop"}`, async ({ browser }, testInfo) => {
    const page = await browser.newPage({
      viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 1000 },
      isMobile: mobile,
      hasTouch: mobile,
    });
    try {
      const earlier: ChatMessage = {
        id: crypto.randomUUID(), clientMessageId: crypto.randomUUID(),
        senderId: SHOWCASE_GUIDE.id, nickname: SHOWCASE_GUIDE.name,
        body: "이전 안내 방송입니다.", createdAt: Date.now() - 120_000,
      };
      let socket: WebSocketRoute | undefined;
      await page.routeWebSocket((url) => url.pathname === "/room", (client) => {
        socket = client;
        const server = client.connectToServer();
        server.onMessage((raw) => {
          const event: ServerMessage | null = typeof raw === "string" && raw.startsWith("{") ? JSON.parse(raw) : null;
          if (event?.type === "room.snapshot") {
            client.send(JSON.stringify({ ...event, recentChat: [...event.recentChat, earlier] }));
          } else if (event?.type !== "chat.message" || !event.announcement) {
            client.send(raw);
          }
        });
      });
      const routeStart = Math.floor(Date.now() / GUIDE_WALK_INTERVAL) * GUIDE_WALK_INTERVAL;
      const nearEntrance = routeStart + 1000;
      await page.clock.setFixedTime(nearEntrance);
      await enter(page, "정기 안내 관람객");
      const world = page.getByRole("region", { name: "전시장 조작 화면" });
      const actor = world.getByRole("button", { name: "명비AI와 대화" });
      const bubble = world.locator("[data-guide-announcement]");
      await expect(actor).toBeVisible();
      await expect(bubble).toHaveCount(0);
      const chat = page.getByLabel("전체 채팅 메시지");
      if (!mobile) {
        await world.focus();
        await page.keyboard.press("Enter");
        await expect(chat).toBeFocused();
      }

      const body = GUIDE_ANNOUNCEMENTS[0];
      if (!socket) throw new Error("Missing room socket");
      socket.send(JSON.stringify({
        type: "chat.message",
        announcement: true,
        message: { ...earlier, id: crypto.randomUUID(), clientMessageId: crypto.randomUUID(), body, createdAt: Date.now() },
      }));
      await expect(bubble).toBeVisible();
      await expect(bubble).toHaveText(body);
      const before = await bubble.boundingBox();
      await page.clock.setFixedTime(nearEntrance + 1200);
      await expect.poll(async () => (await bubble.boundingBox())?.x).not.toBe(before?.x);
      await expect(bubble).toBeInViewport();
      await world.screenshot({ path: testInfo.outputPath("guide-announcement.png") });
      if (mobile) {
        const history = page.getByRole("button", { name: "대화 내역" });
        await expect(history).toHaveAttribute("aria-expanded", "false");
        const timeOutsideView = Array.from({ length: 240 }, (_, index) => routeStart + 1000 * index)
          .find((time) => getGuidePose(time).x < 170 || getGuidePose(time).x > 1100);
        if (timeOutsideView === undefined) throw new Error("Missing route outside the mobile camera");
        await page.clock.setFixedTime(timeOutsideView);
        await expect(bubble).toBeHidden();
        await page.clock.setFixedTime(nearEntrance);
        await expect(bubble).toBeVisible();
        await actor.tap();
        await expect(chat).toHaveValue("@명비AI ");
        await expect(history).toHaveAttribute("aria-expanded", "true");
      } else {
        await expect(chat).toBeFocused();
      }
      const log = page.getByRole("log");
      await expect(log.getByText(earlier.body, { exact: true })).toBeVisible();
      await expect(log.getByText(body, { exact: true }).last()).toBeVisible();
      await expect(bubble).toHaveCount(0, { timeout: 8000 });
    } finally {
      await page.close();
    }
  });
}

test("provides the external browser fallback only in KakaoTalk", async ({ browser }) => {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 Chrome/126.0.0.0 Mobile Safari/537.36 KAKAOTALK/10.8.3 (INAPP)",
  });
  try {
    await page.goto("/ai-course/showcase?ref=chat#showcase-works");
    const fallback = page.getByRole("region", { name: "카카오톡 브라우저 안내" });
    await expect(fallback.getByRole("button", { name: "기본 브라우저로 열기" })).toBeVisible();
    await expect(fallback.getByText(/다른 브라우저로 열기/)).toBeVisible();
    await fallback.getByRole("button", { name: "안내 닫기" }).click();
    await expect(fallback).toHaveCount(0);
  } finally {
    await page.close();
  }
});

test("shows a workstation preview on approach without taking movement or focus", async ({ browser }, testInfo) => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const moves: { x: number; y: number }[] = [];
  page.on("websocket", (socket) => socket.on("framesent", (frame) => {
    try {
      const message = JSON.parse(String(frame.payload));
      if (message.type === "move") moves.push(message);
    } catch {}
  }));
  try {
    await startInFrontOfBooth(page, 493);
    await enter(page, "자료실 관람객");
    const preview = page.getByRole("complementary", { name: "작품 미리보기" });
    const world = page.getByRole("region", { name: "전시장 조작 화면" });
    await world.focus();
    await expect(preview).toHaveCount(0);
    await whileHolding(page, "ArrowUp", () => expect(preview).toBeVisible({ timeout: 3500 }));
    await expect(world).toBeFocused();
    await expect(preview).toContainText("테스트용 작품");
    await expect(preview).toContainText("브라우저 흐름을 확인하기 위한 로컬 전용 작품");
    async function coversOnlyActiveDesk() {
      const [canvas, window] = await Promise.all([
        world.locator("canvas").boundingBox(),
        preview.boundingBox(),
      ]);
      if (!canvas || !window) return false;
      const zoom = Math.min(canvas.width / WORLD.width, canvas.height / WORLD.height);
      const mapLeft = canvas.x + (canvas.width - WORLD.width * zoom) / 2;
      const mapTop = canvas.y + (canvas.height - WORLD.height * zoom) / 2;
      const halfDesk = BOOTH_FOOTPRINT.width / 2;
      const first = BOOTHS[0];
      const deskBottom = first.y + BOOTH_FOOTPRINT.height / 2;
      return (
        window.x <= mapLeft + (first.x - halfDesk) * zoom + 2 &&
        window.x + window.width >= mapLeft + (first.x + halfDesk) * zoom - 2 &&
        window.y <= mapTop + (deskBottom - 188) * zoom + 2 &&
        window.y + window.height >= mapTop + deskBottom * zoom - 2 &&
        window.x + window.width < mapLeft + (BOOTHS[1].x - halfDesk) * zoom
      );
    }
    await expect.poll(coversOnlyActiveDesk).toBe(true);
    await page.setViewportSize({ width: 1366, height: 900 });
    await expect.poll(coversOnlyActiveDesk).toBe(true);
    await whileHolding(page, "ArrowRight", () => expect.poll(() => moves.at(-1)?.x ?? 0).toBeGreaterThan(254));
    await expect(preview).toBeVisible();
    await page.getByLabel("전체 채팅 메시지").fill("말풍선도 크게 볼 수 있어요!");
    await page.getByLabel("전체 채팅 메시지").press("Enter");
    await expect(page.getByRole("log").getByText("말풍선도 크게 볼 수 있어요!").last()).toBeVisible();
    await world.screenshot({ path: testInfo.outputPath("desktop-preview.png") });

    await preview.getByRole("button", { name: "닫기" }).click();
    await expect(world).toBeFocused();
    await whileHolding(page, "ArrowLeft", () => expect.poll(() => moves.at(-1)?.x ?? 999).toBeLessThan(250));
    await expect(preview).toHaveCount(0);
    await whileHolding(page, "ArrowDown", () => expect.poll(() => moves.at(-1)?.y ?? 0).toBeGreaterThan(489));
    await whileHolding(page, "ArrowUp", () => expect(preview).toBeVisible());
    await page.context().route("https://example.com/", (route) => route.fulfill({ body: "테스트용 작품" }));
    const [work] = await Promise.all([
      page.waitForEvent("popup"),
      preview.getByRole("link", { name: "작품 보기" }).click(),
    ]);
    await expect(work).toHaveURL("https://example.com/");
    await work.close();
    await expect(page).toHaveURL(/\/ai-course\/showcase$/);
    await expect(page.getByRole("dialog")).toHaveCount(0);

    await preview.getByRole("button", { name: "방명록" }).press("Space");
    const guestbook = page.getByRole("dialog", { name: "테스트용 작품 방명록" });
    await expect(guestbook.getByLabel("작품에 남길 댓글")).toBeVisible();
    await expect(guestbook.getByRole("link")).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(guestbook).toHaveCount(0);
    await expect(world).toBeFocused();
    await expect(preview).toBeVisible();
    await preview.getByRole("button", { name: "닫기" }).click();
    await page.keyboard.press("e");
    await expect(preview).toBeVisible();
  } finally {
    await page.close();
  }
});

test("keeps the mobile joystick usable while the preview is showing", async ({ browser }, testInfo) => {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  try {
    await startInFrontOfBooth(page, 430);
    await enter(page, "전시장을둘러보는긴닉네임관람객");
    const preview = page.getByRole("complementary", { name: "작품 미리보기" });
    const world = page.getByRole("region", { name: "전시장 조작 화면" });
    const joystick = page.getByLabel("캐릭터 이동 조이스틱");
    await expect(preview).toBeVisible();
    const input = page.getByLabel("전체 채팅 메시지");
    await expect(input).toBeInViewport();
    await input.fill("공백없이길게쓴한글메시지도말풍선안에서보기좋게줄바꿈됩니다");
    await input.press("Enter");
    await expect(world).toBeFocused();
    await expect(input).toHaveValue("");
    await expect(joystick).toBeInViewport();
    await world.screenshot({ path: testInfo.outputPath("mobile-preview.png") });
    await preview.getByRole("button", { name: "방명록" }).tap();
    const guestbook = page.getByRole("dialog", { name: "테스트용 작품 방명록" });
    await expect(guestbook.getByLabel("작품에 남길 댓글")).toBeVisible();
    await expect(page).toHaveURL(/\/ai-course\/showcase$/);
    await guestbook.getByRole("button", { name: "닫기" }).tap();
    await expect(guestbook).toHaveCount(0);
    await expect(world).toBeFocused();
    const panel = await preview.boundingBox();
    const stick = await joystick.boundingBox();
    if (!panel || !stick) throw new Error("Missing preview or joystick");
    expect(panel.y + panel.height).toBeLessThan(stick.y);
    const x = stick.x + stick.width / 2;
    const y = stick.y + stick.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, y + 30);
    try {
      await expect(preview).toHaveCount(0);
    } finally {
      await page.mouse.up();
    }
  } finally {
    await page.close();
  }
});

test("keeps walking forward when the server's own position updates arrive late", async ({
  browser,
}) => {
  const a = await browser.newPage();
  const b = await browser.newPage();
  const moves: number[] = [];
  let delayed: { x: number; release: () => void } | undefined;
  await a.routeWebSocket((url) => url.pathname === "/room", (client) => {
    const server = client.connectToServer();
    client.onMessage((message) => {
      if (typeof message === "string" && message !== "ping") {
        const data = JSON.parse(message);
        if (data.type === "move" && data.moving) moves.push(data.x);
      }
      server.send(message);
    });
    server.onMessage((message) => {
      if (typeof message === "string" && message !== "pong") {
        const data = JSON.parse(message);
        if (data.type === "players.patch") {
          const player = data.players.find((p: { seq: number }) => p.seq > 0);
          if (player) {
            delayed ??= { x: player.x, release: () => client.send(message) };
            return;
          }
        }
      }
      client.send(message);
    });
  });
  try {
    await enter(b, "지연 관찰자");
    await enter(a, "지연 검증자");
    await expect(a.getByText("2명 함께 관람 중")).toBeVisible();
    await a.bringToFront();
    await a.keyboard.down("ArrowRight");
    try {
      await expect.poll(() => delayed).toBeDefined();
      await expect
        .poll(() => (moves.at(-1) ?? 0) - delayed!.x, { timeout: 20000 })
        .toBeGreaterThan(115);
      const count = moves.length;
      delayed!.release();
      await expect.poll(() => moves.length).toBeGreaterThanOrEqual(count + 2);
    } finally {
      await a.keyboard.up("ArrowRight");
    }
    expect(moves.slice(1).every((x, i) => x >= moves[i])).toBe(true);
  } finally {
    await a.close();
    await b.close();
  }
});

test("recovers the current visitors and chat history after losing a connection", async ({
  browser,
}) => {
  const a = await browser.newPage();
  const b = await browser.newPage();
  let disconnect: (() => Promise<void>) | undefined;
  let snapshots = 0;
  await a.routeWebSocket((url) => url.pathname === "/room", (client) => {
    const server = client.connectToServer();
    disconnect = async () => {
      await server.close({ code: 1012 });
      await client.close({ code: 1012 });
    };
    server.onMessage((message) => {
      if (typeof message === "string" && message.includes('"room.snapshot"'))
        snapshots++;
      client.send(message);
    });
  });
  try {
    await enter(b, "먼저 떠나는 관람객");
    await enter(a, "다시 연결할 관람객");
    await expect(a.getByText("2명 함께 관람 중")).toBeVisible();
    const greeting = `다시 만나도 한 번만 표시 ${Date.now()}`;
    await b.getByLabel("전체 채팅 메시지").fill(greeting);
    await b.getByRole("button", { name: "보내기", exact: true }).click();
    const message = a.getByRole("log").getByText(greeting, { exact: true });
    await expect(message).toHaveCount(1);
    await disconnect!();
    await b.close();
    await expect.poll(() => snapshots).toBe(2);
    await expect(a.getByText("1명 함께 관람 중")).toBeVisible();
    await expect(message).toHaveCount(1);
  } finally {
    await a.close();
    await b.close();
  }
});
