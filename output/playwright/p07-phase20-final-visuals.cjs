async (page) => {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 20,
    downloadThroughput: 10485760,
    uploadThroughput: 1048576,
    connectionType: "wifi",
  });
  const waitForActualBudget = async () => {
    while (true) {
      const response = await page.request.get(
        "http://127.0.0.1:4000/api/v1/reader/works/p07-proof-manga/chapters/1/progress",
      );
      const budget = /r=(\d+); t=(\d+)/.exec(
        response.headers()["ratelimit"] ?? "",
      );
      if (budget === null)
        throw new Error("Missing actual rate-limit guidance");
      if (Number(budget[1]) >= 80) return;
      await page.waitForTimeout(Math.min(Number(budget[2]) + 1, 60) * 1000);
    }
  };
  let stage = "start";
  try {
    await page.bringToFront();
    if (page.url().includes("/auth/login")) {
      await page
        .getByRole("textbox", { name: "البريد الإلكتروني", exact: true })
        .fill("reader-a@p07.example.test");
      await page
        .getByRole("textbox", { name: "كلمة المرور", exact: true })
        .fill("Disposable-reader-123!");
      await page
        .getByRole("button", { name: "تسجيل الدخول", exact: true })
        .click();
      await page.waitForURL((url) => !url.pathname.includes("/auth/login"));
    }

    await page.unrouteAll({ behavior: "ignoreErrors" });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.setViewportSize({ width: 1366, height: 900 });
    await waitForActualBudget();
    await page.goto("http://localhost:3107/story/p07-proof-manga");
    const bookmark = page.getByRole("button", {
      name: "احفظ في المكتبة",
      exact: true,
    });
    await page.waitForFunction(() =>
      [...document.querySelectorAll("button")].some(
        (b) =>
          ["احفظ في المكتبة", "محفوظ"].includes(b.textContent.trim()) &&
          !b.disabled,
      ),
    );
    if (await bookmark.count()) {
      const persisted = page.waitForResponse(
        (r) =>
          r.request().method() === "PUT" &&
          r.url().includes("/bookmark") &&
          r.status() === 200,
      );
      await bookmark.click();
      await persisted;
      await page.getByRole("button", { name: "محفوظ", exact: true }).waitFor();
    }
    await page
      .getByRole("link", { name: "متابعة القراءة — الفصل 1", exact: true })
      .waitFor();
    await waitForActualBudget();
    await page.goto("http://localhost:3107/library");
    await page.locator('a[href="/story/p07-proof-manga/chapter/01"]').waitFor();
    await waitForActualBudget();
    await page.reload();
    await page.locator('a[href="/story/p07-proof-manga/chapter/01"]').waitFor();
    const data = await (
      await page.request.get("http://127.0.0.1:4101/state")
    ).json();
    let descriptor;
    const description = page.waitForResponse(
      (response) =>
        response.status() === 200 &&
        response.url().endsWith("/reader/works/p07-proof-manga/chapters/1"),
    );
    const writes = [];
    const observe = (request) => {
      if (
        request.method() === "PUT" &&
        request.url().endsWith("/chapters/1/progress")
      )
        writes.push(request.url());
    };
    page.on("request", observe);
    await page.locator('a[href="/story/p07-proof-manga/chapter/01"]').click();
    descriptor = (await (await description).json()).data;
    const saved = data.progress
      .filter(
        (row) =>
          row.chapterId === descriptor.chapterId &&
          row.userId === "f3568acb-4141-478e-98fd-b92fd017733d",
      )
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
    const index = descriptor.content.pages.findIndex(
      (p) =>
        p.pageId === saved.locator.pageId &&
        p.assetId === saved.locator.assetId,
    );
    if (index < 0) throw new Error("Saved useful page lost identity");
    const image = page.getByAltText(`صفحة ${index + 1}`, { exact: true });
    await image.waitFor();
    stage = "restore image";
    await page.waitForFunction((index) => {
      const img = document.querySelector(`[data-reader-page="${index}"] img`);
      return img?.complete && img.naturalWidth > 0;
    }, index);
    await page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve)),
        ),
    );
    const box = await page
      .locator(`[data-reader-page="${index}"]`)
      .boundingBox();
    const expectedY = Math.min(0, 900 - saved.locator.offset * box.height);
    if (Math.abs(box.y - expectedY) > 2)
      throw new Error(JSON.stringify({ actualY: box.y, expectedY, index }));
    let restoreWrite = false;
    await page
      .waitForResponse(
        (response) =>
          response.request().method() === "PUT" &&
          response.url().endsWith("/chapters/1/progress"),
        { timeout: 5000 },
      )
      .then(
        () => {
          restoreWrite = true;
        },
        (error) => {
          if (error.name !== "TimeoutError") throw error;
        },
      );
    if (restoreWrite || writes.length)
      throw new Error("Valid restoration advanced progress");
    page.off("request", observe);
    const restored = {
      page: index + 1,
      offset: saved.locator.offset,
      actualY: box.y,
      expectedY,
      progressWrites: 0,
      negativeObservationMs: 5000,
    };
    for (const [name, width, height] of [
      ["wide", 1366, 900],
      ["narrow", 390, 844],
    ]) {
      await page.setViewportSize({ width, height });
      await waitForActualBudget();
      await page.goto("http://localhost:3107/story/p07-proof-manga");
      await page
        .getByRole("link", { name: "متابعة القراءة — الفصل 1", exact: true })
        .waitFor();
      await page.screenshot({
        path: `output/playwright/p07-phase20-after-detail-${name}.png`,
      });
      await waitForActualBudget();
      await page.goto("http://localhost:3107/story/p07-proof-manga/chapter/01");
      await page
        .locator('[data-reader-page="0"]')
        .waitFor({ state: "attached" });
      await page.locator('[data-reader-page="0"]').scrollIntoViewIfNeeded();
      stage = `screenshot ${name}`;
      await page.waitForFunction(() => {
        const img = document.querySelector('[data-reader-page="0"] img');
        return (
          img?.complete &&
          img.naturalWidth > 0 &&
          getComputedStyle(img).opacity === "1"
        );
      });
      await page.screenshot({
        path: `output/playwright/p07-phase20-after-reader-${name}.png`,
      });
      const layout = await page.evaluate(() => ({
        rtl: document.querySelector('[dir="rtl"]') !== null,
        overflow: document.documentElement.scrollWidth > innerWidth,
      }));
      if (!layout.rtl || layout.overflow)
        throw new Error(JSON.stringify(layout));
    }
    await page
      .getByRole("link", { name: "تفاصيل العمل", exact: true })
      .first()
      .click();
    stage = "teardown";
    await page.waitForFunction(() => window.__p07.ledger.size === 0);
    return {
      freshSessionRestore: restored,
      wideNarrowRTL: true,
      horizontalOverflow: false,
      readerOwnedUrlsAfterExit: 0,
    };
  } catch (error) {
    throw new Error(
      JSON.stringify({
        error: String(error),
        stage,
        url: page.url(),
        images: await page
          .locator("[data-reader-page] img")
          .evaluateAll((imgs) =>
            imgs.map((i) => ({
              alt: i.alt,
              complete: i.complete,
              w: i.naturalWidth,
              opacity: getComputedStyle(i).opacity,
            })),
          ),
        metrics: await page.evaluate(() => window.__p07?.metrics),
      }),
    );
  } finally {
    await cdp.detach();
  }
};
