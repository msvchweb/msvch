import { test, expect, type Page } from "@playwright/test";

test("a host, a projection screen and four phones share three games", async ({
  browser,
  page,
}, info) => {
  const errors: string[] = [];
  function check(tab: Page) {
    tab.on("pageerror", (error) => errors.push(error.message));
    tab.on("response", (res) => {
      if (res.status() >= 400 && res.url().includes("/api/teamgame/"))
        console.warn(res.status(), res.url());
    });
  }
  check(page);
  page.on("requestfailed", (req) => {
    if (req.url().includes("/api/teamgame/"))
      console.warn(req.method(), req.url(), req.failure());
  });
  const unauth = await page.request.post("/api/teamgame/rooms", { data: {} });
  expect(unauth.status()).toBe(401);
  await page.route("**/api/teamgame/**", (route) =>
    route.continue({
      headers: {
        ...route.request().headers(),
        authorization: "Bearer teamgame-test-host",
      },
    }),
  );
  await page.goto("/teamgame");
  await expect(page.locator(".tg-card")).toHaveCount(25);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    /noindex/,
  );
  await page.screenshot({
    path: info.outputPath("host.png"),
    caret: "initial",
  });
  await page.getByRole("button", { name: "팀 줄이기" }).click();
  await page.getByRole("button", { name: "팀 줄이기" }).click();
  const roomCreated = page.waitForResponse((res) =>
    res.url().endsWith("/api/teamgame/rooms"),
  );
  await page.getByRole("button", { name: "게임방 만들기" }).click();
  const created = await roomCreated;
  expect(created.status(), await created.text()).toBe(200);
  await expect(page).toHaveURL(/teamgame\?room=[A-Z0-9]{8}/);
  const code = new URL(page.url()).searchParams.get("room");
  await expect(page.getByRole("img", { name: "참가 QR 코드" })).toBeVisible();
  const display = await browser.newPage({
    viewport: { width: 1280, height: 720 },
  });
  check(display);
  await display.goto("/teamgame/display/" + code);
  await expect(
    display.getByRole("img", { name: "참가 QR 코드" }),
  ).toBeVisible();
  const phones = await Promise.all(
    Array.from({ length: 4 }, async (_, i) => {
      const phone = await browser.newPage({
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
      });
      check(phone);
      await phone.goto("/teamgame/join/" + code);
      await phone
        .locator(".tg-team")
        .nth(i % 2)
        .click();
      await expect(phone.getByText("연결됨")).toBeVisible();
      return phone;
    }),
  );
  await expect(display.getByText("4명 참가")).toBeVisible();
  await display.screenshot({ path: info.outputPath("display.png") });
  await phones[0].screenshot({ path: info.outputPath("phone.png") });
  const start = async () => {
    await page.getByRole("button", { name: "경기 시작" }).click();
    await expect(display.getByText("실시간 기록")).toBeVisible();
  };
  await start();
  await Promise.all(
    phones.map((p) => p.locator(".tg-keys button").nth(2).tap()),
  );
  await expect(phones[0].getByText(/균형 성공/)).toBeVisible();
  await phones[0].screenshot({ path: info.outputPath("play.png") });
  await phones[0].reload();
  await expect(phones[0].getByText("연결됨")).toBeVisible();
  await expect(display.getByText("경기 결과")).toBeVisible({ timeout: 40000 });
  await page.locator(".tg-card").filter({ hasText: "거울 우체국" }).click();
  await expect(
    phones[0].getByRole("heading", { name: "거울 우체국" }),
  ).toBeVisible();
  const volunteers = phones.slice(0, 2);
  for (const phone of volunteers) {
    if (await phone.getByText("제가 대표할게요").isVisible())
      await phone.getByText("제가 대표할게요").click();
    await expect(phone.getByText("이번 경기의 대표예요")).toBeVisible();
  }
  await start();
  await volunteers[0].getByText("중앙 회전").tap();
  await volunteers[1].getByText("배달 확인").tap();
  await expect(phones[2].getByText(/대표 선수를/)).toBeVisible();
  await page.reload();
  await expect(page.getByText("이번 경기 취소")).toBeVisible();
  await expect(display.getByText("경기 결과")).toBeVisible({ timeout: 56000 });
  await page.locator(".tg-card").filter({ hasText: "레일 교대" }).click();
  await expect(
    phones[1].getByRole("heading", { name: "레일 교대" }),
  ).toBeVisible();
  await start();
  await Promise.all(
    phones.map((phone) => phone.getByRole("button", { name: "위 선로" }).tap()),
  );
  await expect(display.getByText("경기 결과")).toBeVisible({ timeout: 51000 });
  await display.screenshot({ path: info.outputPath("results.png") });
  await expect(page.getByText("경기 기록 3개")).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByText("행사 종료").click();
  await expect(
    display.getByRole("heading", { name: "최종 순위 발표" }),
  ).toBeVisible();
  await expect(
    phones[3].getByRole("heading", { name: "최종 순위" }),
  ).toBeVisible();
  expect(errors).toEqual([]);
  await Promise.all([...phones, display].map((tab) => tab.close()));
});

test("protects owner actions and fits eight teams on a 720p projector", async ({
  page,
  request,
}) => {
  const base = "/api/teamgame/rooms";
  const auth = (id: string) => ({
    authorization: "Bearer teamgame-test-" + id,
  });
  const data = {
    teams: Array.from({ length: 8 }, (_, i) => "우리 " + (i + 1) + "팀"),
    requestId: crypto.randomUUID(),
    game: 17,
  };
  expect(
    (await request.post(base, { data, headers: auth("member") })).status(),
  ).toBe(403);
  const created = await request.post(base, { data, headers: auth("host") });
  expect(created.status()).toBe(200);
  const { code } = await created.json();
  const url = base + "/" + code;
  expect(
    (
      await request.get(url + "?role=host", { headers: auth("other") })
    ).status(),
  ).toBe(403);
  const command = {
    type: "close",
    requestId: crypto.randomUUID(),
    expectedRevision: 1,
  };
  for (const role of ["display", "player"])
    expect(
      (
        await request.post(url + "/command", { data: { ...command, role } })
      ).status(),
    ).toBe(403);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/teamgame/display/" + code);
  await expect(page.locator(".tg-row")).toHaveCount(8);
  await expect(page.getByRole("img", { name: "참가 QR 코드" })).toBeVisible();
  await expect(page.locator(".tg-row").last()).toBeInViewport({ ratio: 1 });
});
