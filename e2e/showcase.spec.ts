import { expect, test, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";
import { hash, signToken } from "../shared/showcase/crypto";
import { BOOTH_FOOTPRINT, BOOTHS, WORLD } from "../shared/showcase/map";
const config = dotenv.parse(
  fs.readFileSync(path.join(process.cwd(), ".env.local")),
);
test.skip(
  process.env.SHOWCASE_E2E !== "1",
  "Opt in to local-only exhibition integration tests with SHOWCASE_E2E=1.",
);
test.beforeAll(async () => {
  const origin = new URL(config.SHOWCASE_WORKER_URL);
  if (!["127.0.0.1", "localhost"].includes(origin.hostname))
    throw new Error("E2E fixtures must only target a local Worker");
  async function call(method: string, route: string, input?: unknown) {
    const body = input ? JSON.stringify(input) : "";
    const token = await signToken(
      {
        aud: "service",
        exp: Date.now() + 60000,
        method,
        path: route,
        bodyHash: await hash(body),
        actor: {
          kind: "admin",
          userId: "42c023e4-c6de-4cda-b7cf-cb01f1bd02fd",
        },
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
    return response.json();
  }
  const projects = await call("GET", "/admin/projects");
  const existing = projects.find(
    (p: { slug: string }) => p.slug === "local-demo",
  );
  await call(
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
  await expect(page.locator("canvas")).toBeVisible();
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
      fullPage: true,
    });
    await a.getByRole("button", { name: "채팅 열기" }).click();
    await expect(a.getByLabel("전체 채팅 메시지")).toBeVisible();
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
    await preview.getByRole("button", { name: "작품 보기" }).click();
    const detail = page.getByRole("dialog", { name: "테스트용 작품" });
    await expect(detail.getByLabel("작품에 남길 댓글")).toBeVisible();
    await detail.getByRole("button", { name: "닫기" }).click();
    await expect(detail).toHaveCount(0);
    await expect(preview).toBeVisible();
    await page.keyboard.press("e");
    await expect(detail).toBeVisible();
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
    await page.getByRole("button", { name: "채팅 열기" }).click();
    const input = page.getByLabel("전체 채팅 메시지");
    await input.fill("공백없이길게쓴한글메시지도말풍선안에서보기좋게줄바꿈됩니다");
    await input.press("Enter");
    await expect(world).toBeFocused();
    await expect(input).toHaveValue("");
    await expect(joystick).toBeInViewport();
    await world.screenshot({ path: testInfo.outputPath("mobile-preview.png") });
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
