async (page) => {
  const created = [
    {
      type: "manga",
      slug: "p07-ui-manga-e0a42d0e",
      workId: "d297dd1d-ae9f-42c6-90dd-a9f8b2ba761e",
      chapterId: "7df2a1db-3b93-4f05-8c6b-8431cee0a3ff",
      workStatus: "published",
      chapterPublished: true,
    },
    {
      type: "novel",
      slug: "p07-ui-novel-f3cec877",
      workId: "0fc9e57a-94a3-461c-85df-0412813ac3d4",
      chapterId: "4512218c-3b3f-4f26-97b2-7c023af4c08a",
      workStatus: "published",
      chapterPublished: true,
    },
  ];
  const assert = (condition, message) => {
    if (!condition) throw new Error(message);
  };
  const state = async () =>
    (await page.request.get("http://127.0.0.1:4001/state")).json();
  await page.bringToFront();
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 20,
    downloadThroughput: 10485760,
    uploadThroughput: 1048576,
    connectionType: "wifi",
  });
  const ordinaryReader = [];
  for (const item of created) {
    const prior = await state(),
      existing = prior.progress.find((row) => row.chapterId === item.chapterId);
    const opened = page.waitForResponse(
      (response) =>
        response.request().method() === "POST" &&
        response.url().includes(`/reader/works/${item.slug}/chapters/1/opens`),
    );
    const saved = existing
      ? null
      : page.waitForResponse(
          (response) =>
            response.request().method() === "PUT" &&
            response.status() === 200 &&
            response
              .url()
              .includes(`/reader/works/${item.slug}/chapters/1/progress`),
        );
    await page.goto(`http://localhost:3107/story/${item.slug}/chapter/01`);
    await page
      .locator(item.type === "manga" ? '[data-reader-page="0"]' : "article")
      .scrollIntoViewIfNeeded();
    await opened;
    if (saved) await saved;
    const row = (await state()).progress.find(
      (row) => row.chapterId === item.chapterId,
    );
    assert(row, "Browser-created Chapter did not persist reader progress");
    assert(
      row.locator.kind === (item.type === "manga" ? "illustrated" : "text"),
      "Reader used the wrong canonical content",
    );
    const expected = `/story/${item.slug}/chapter/01`;
    await page
      .getByRole("link", { name: "العودة إلى تفاصيل العمل", exact: true })
      .or(page.getByRole("link", { name: "تفاصيل العمل", exact: true }).first())
      .first()
      .click();
    await page
      .getByRole("link", { name: "متابعة القراءة — الفصل 1", exact: true })
      .waitFor();
    const bookmark = page.getByRole("button", {
      name: "احفظ في المكتبة",
      exact: true,
    });
    if (await bookmark.count()) {
      await bookmark.click();
      await page.getByRole("button", { name: "محفوظ", exact: true }).waitFor();
    }
    const beforeConsumers = await state();
    await page.goto("http://localhost:3107/library");
    await page.locator(`a[href="${expected}"]`).waitFor();
    await page.goto("http://localhost:3107/dashboard");
    await page.reload();
    await page.locator(`a[href="${expected}"]`).waitFor();
    const afterConsumers = await state();
    assert(
      JSON.stringify(beforeConsumers.progress) ===
        JSON.stringify(afterConsumers.progress) &&
        beforeConsumers.opens.length === afterConsumers.opens.length,
      "Resume reads made a reader write",
    );
    ordinaryReader.push({
      type: item.type,
      slug: item.slug,
      kind: row.locator.kind,
      percentage: row.percentage,
      completed: row.completedAt !== null,
      threeConsumers: expected,
      readWrites: 0,
    });
  }
  await page.evaluate(() => {
    window.__p07stage = "single-mode";
  });
  const lastSaved = page.waitForResponse(
    async (response) =>
      response.request().method() === "PUT" &&
      response.status() === 200 &&
      response.url().endsWith("/chapters/1/progress") &&
      (await response.json()).data.progress.percentage > 95,
  );
  await page.goto("http://localhost:3107/story/p07-proof-manga/chapter/01");
  await page.locator('[data-reader-page="31"]').scrollIntoViewIfNeeded();
  await page.waitForFunction(() => {
    const img = document.querySelector('[data-reader-page="31"] img');
    return img?.complete && img.naturalWidth > 0;
  });
  await lastSaved;
  const mode = async (label) => {
    await page
      .getByRole("button", { name: "الوضع:", exact: true })
      .last()
      .click();
    await page.getByRole("option", { name: label, exact: true }).click();
  };
  await mode("صورة واحدة");
  await page.waitForFunction(
    () =>
      document.querySelectorAll("#readerarea [data-reader-page]").length ===
        1 &&
      document
        .querySelector("#readerarea [data-reader-page]")
        ?.getAttribute("data-reader-page") === "31",
  );
  await mode("الفصل بالكامل");
  await page.waitForFunction(
    () =>
      document.querySelectorAll("#readerarea [data-reader-page]").length === 32,
  );
  await page.waitForFunction(() => {
    const box = document
      .querySelector('[data-reader-page="31"]')
      .getBoundingClientRect();
    return box.bottom > 0 && box.top < innerHeight;
  });
  await mode("صورة واحدة");
  await page.evaluate(() => {
    window.__p07stage = "motion-change";
  });
  // This second long segment starts only after the unchanged server budget admits it.
  while (true) {
    const response = await page.request.get(
      "http://127.0.0.1:4000/api/v1/reader/works/p07-proof-manga/chapters/1/progress",
    );
    const budget = /r=(\d+); t=(\d+)/.exec(
      response.headers()["ratelimit"] ?? "",
    );
    assert(budget, "Missing actual rate-limit guidance");
    if (Number(budget[1]) >= 80) break;
    await page.waitForTimeout(Math.min(Number(budget[2]) + 1, 60) * 1000);
  }
  const oldUrls = await page.evaluate(() => [...window.__p07.ledger.keys()]);
  await page.evaluate(() => {
    const connection = navigator.connection;
    Object.defineProperty(connection, "saveData", {
      configurable: true,
      value: true,
    });
    Object.defineProperty(connection, "effectiveType", {
      configurable: true,
      value: "3g",
    });
    connection.dispatchEvent(new Event("change"));
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.waitForFunction(
    (urls) => urls.every((url) => !window.__p07.ledger.has(url)),
    oldUrls,
  );
  await page.waitForFunction(() => window.__p07.metrics.transfers === 0);
  await page.evaluate(() => {
    window.__p07.metrics.peakTransfers = 0;
  });
  await page.evaluate(() => {
    window.__p07stage = "single-reversal";
  });
  for (let number = 31; number >= 2; number--) {
    await page
      .locator("#readerarea")
      .getByRole("button", { name: "السابق", exact: true })
      .click();
    await page.getByAltText(`صفحة ${number}`, { exact: true }).waitFor();
    await page.waitForFunction((number) => {
      const img = document.querySelector(
        `[data-reader-page="${number - 1}"] img`,
      );
      return img?.complete && img.naturalWidth > 0;
    }, number);
  }
  await page.locator('[data-reader-page="1"]').evaluate((element) =>
    window.scrollTo({
      top: element.getBoundingClientRect().top + scrollY,
      behavior: "instant",
    }),
  );
  await page.waitForFunction(() => {
    const img = document.querySelector('[data-reader-page="1"] img');
    return img?.naturalWidth > 0 && getComputedStyle(img).opacity === "1";
  });
  const constrainedPeak = await page.evaluate(
    () => window.__p07.metrics.peakTransfers,
  );
  assert(constrainedPeak <= 1, "Constrained single-mode transfer ceiling");
  const artwork = await page
    .locator('[data-reader-page="1"] img')
    .boundingBox();
  const clip = {
    x: artwork.x + 16,
    y: Math.max(artwork.y + 16, 16),
    width: Math.min(artwork.width - 40, 300),
    height: 300,
  };
  const frames = [];
  for (let index = 0; index < 3; index++) {
    await page.evaluate(
      () => new Promise((resolve) => setTimeout(resolve, 150)),
    );
    frames.push(
      (
        await page.screenshot({
          clip,
          animations: "disabled",
          path: `output/playwright/p07-phase18-single-still-${index}.png`,
        })
      ).toString("base64"),
    );
  }
  assert(new Set(frames).size === 1, "Reduced-motion single mode animated");
  await page
    .getByRole("link", { name: "تفاصيل العمل", exact: true })
    .first()
    .click();
  await page.waitForFunction(() => window.__p07.ledger.size === 0);
  const teardown = await page.evaluate(() => ({
    created: window.__p07.metrics.created,
    revoked: window.__p07.metrics.revoked,
    active: window.__p07.ledger.size,
  }));
  assert(teardown.created === teardown.revoked, "Single-mode obsolete URLs");
  await page.evaluate(() => {
    window.__p07stage = "hidden-text";
  });
  const background = await page.context().newPage();
  await page.bringToFront();
  await background.goto(
    "http://localhost:3107/story/p07-proof-novel/chapter/02",
  );
  await background.locator("article").waitFor({ state: "attached" });
  assert(
    (await background.evaluate(() => document.visibilityState)) === "hidden",
    "Text tab was not natively hidden",
  );
  let hiddenWrite = false;
  await background
    .waitForResponse(
      (response) =>
        ["PUT", "POST"].includes(response.request().method()) &&
        /\/chapters\/2\/(?:progress|opens)$/.test(response.url()),
      { timeout: 5000 },
    )
    .then(
      () => {
        hiddenWrite = true;
      },
      (error) => {
        if (error.name !== "TimeoutError") throw error;
      },
    );
  assert(!hiddenWrite, "Hidden text advanced/opened");
  const textOpened = background.waitForResponse(
    (response) =>
      response.request().method() === "POST" &&
      response.url().endsWith("/chapters/2/opens"),
  );
  await background.bringToFront();
  await textOpened;
  await background.close();
  await page.bringToFront();
  await cdp.detach();
  return {
    ordinaryReader,
    singleMode: {
      resumedPage: 32,
      fullReturnPage: 32,
      constrainedPeak,
      reversalToPage: 2,
      reducedStill: true,
      motionRetiredOldUrls: true,
      teardown,
    },
    hiddenText: {
      state: "hidden",
      negativeObservationMs: 5000,
      readWrites: 0,
      foregroundOpen: true,
    },
  };
};
