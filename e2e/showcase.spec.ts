import { expect, test, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";
import { hash, signToken } from "../shared/showcase/crypto";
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
async function enter(page: Page, name: string, screenshot?: string) {
  await page.goto("/ai-course/showcase");
  if (screenshot) await page.screenshot({ path: screenshot, fullPage: true });
  await page.getByRole("button", { name: "전시장 입장", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("어떤 이름으로 만날까요?").fill(name);
  await dialog
    .getByRole("button", { name: "전시장 입장", exact: true })
    .click();
  await expect(page.getByText(/명 함께 관람 중/)).toBeVisible();
  await expect(page.locator("canvas")).toBeVisible();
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
  const updates: { type: string; players?: { id: string; x: number }[] }[] = [];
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
    await enter(b, "관람객 둘");
    await expect(a.getByText("2명 함께 관람 중")).toBeVisible();
    await expect(b.getByText("2명 함께 관람 중")).toBeVisible();
    const selfId = snapshots.find(
      (frame) => frame.type === "room.snapshot",
    )!.selfId;
    await a.bringToFront();
    await a.keyboard.down("ArrowRight");
    try {
      await expect
        .poll(
          () =>
            Math.max(
              0,
              ...updates
                .flatMap((frame) => frame.players ?? [])
                .filter((p) => p.id === selfId)
                .map((p) => p.x),
            ),
          { timeout: 10000 },
        )
        .toBeGreaterThan(680);
    } finally {
      await a.keyboard.up("ArrowRight");
    }
    const greeting = `함께 보는 전시회, 반가워요! ${Date.now()}`;
    await a.getByLabel("전체 채팅 메시지").fill(greeting);
    await a.getByRole("button", { name: "보내기", exact: true }).click();
    await expect(b.getByRole("log").getByText(greeting)).toBeVisible();
    await expect(a.getByLabel("전체 채팅 메시지")).toHaveValue("");
    await a.screenshot({
      path: testInfo.outputPath("desktop-world.png"),
      fullPage: true,
    });
    await a.getByRole("button", { name: "작품 목록", exact: true }).click();
    await a
      .getByRole("dialog")
      .getByRole("link", { name: /테스트용 작품/ })
      .click();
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
