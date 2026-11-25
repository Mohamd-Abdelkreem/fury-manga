async (page) => {
  const assert = (condition, message) => {
    if (!condition) throw new Error(message);
  };
  const state = async () =>
    (await page.request.get("http://127.0.0.1:4101/state")).json();
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 0,
    downloadThroughput: -1,
    uploadThroughput: -1,
    connectionType: "wifi",
  });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.request.post("http://127.0.0.1:4101/progress-clear", { data: {} });
  const before = await state();
  let corrupt = true;
  const pageRoute =
    "**/reader/works/p07-proof-manga/chapters/3/pages/*/content*";
  await page.route(pageRoute, async (route) => {
    if (!corrupt) {
      await route.continue();
      return;
    }
    corrupt = false;
    const real = await route.fetch();
    const bytes = await real.body();
    await route.fulfill({
      status: 200,
      contentType: "image/webp",
      body: bytes.subarray(0, 24),
    });
  });
  await page.goto("http://localhost:3107/story/p07-proof-manga/chapter/03");
  await page.getByText("تعذر تحميل صفحة الفصل.", { exact: true }).waitFor();
  const failed = await state();
  assert(
    failed.opens.length === before.opens.length,
    "Failed display opened the Chapter",
  );
  assert(
    JSON.stringify(failed.progress) === JSON.stringify(before.progress),
    "Failed display advanced progress",
  );
  await page.screenshot({
    path: "output/playwright/p07-phase19-display-error.png",
  });
  const opened = page.waitForResponse(
    (response) =>
      response.request().method() === "POST" &&
      response.url().endsWith("/chapters/3/opens"),
  );
  await page
    .getByRole("button", { name: "إعادة المحاولة", exact: true })
    .click();
  await opened;
  await page.waitForFunction(() => {
    const img = document.querySelector('[data-reader-page="0"] img');
    return img?.complete && img.naturalWidth > 0;
  });
  const recovered = await state();
  assert(
    recovered.opens.length === before.opens.length + 1,
    "Retry was not one intentional open",
  );
  await page.unroute(pageRoute);

  const shortSaved = page.waitForResponse(
    (response) =>
      response.request().method() === "PUT" &&
      response.url().endsWith("/chapters/4/progress"),
  );
  await page.goto("http://localhost:3107/story/p07-proof-novel/chapter/04");
  const acknowledgement = await (await shortSaved).json();
  assert(
    acknowledgement.data.progress.percentage === 100 &&
      acknowledgement.data.progress.completedAt !== null,
    "Short text completion was not acknowledged",
  );
  await page.waitForFunction(() =>
    document
      .querySelector('[aria-label="حالة حفظ موضع القراءة"]')
      ?.textContent.includes("اكتمل الفصل"),
  );
  const afterShort = await state();
  const expected = "/story/p07-proof-novel/chapter/04";
  await page
    .getByRole("link", { name: "العودة إلى تفاصيل العمل", exact: true })
    .click();
  const detail = page.getByRole("link", {
    name: "متابعة القراءة — الفصل 4",
    exact: true,
  });
  await detail.waitFor();
  assert(
    (await detail.getAttribute("href")) === expected,
    "Work-detail resume mismatch",
  );
  const bookmark = page.getByRole("button", {
    name: "احفظ في المكتبة",
    exact: true,
  });
  if (await bookmark.count()) {
    await bookmark.click();
    await page.getByRole("button", { name: "محفوظ", exact: true }).waitFor();
  }
  await page.screenshot({
    path: "output/playwright/p07-phase19-after-detail-wide.png",
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: "output/playwright/p07-phase19-after-detail-narrow.png",
  });
  await page.goto("http://localhost:3107/library");
  await page.locator(`a[href="${expected}"]`).waitFor();
  await page.goto("http://localhost:3107/dashboard");
  await page.locator(`a[href="${expected}"]`).waitFor();
  await page.reload();
  await page.locator(`a[href="${expected}"]`).waitFor();
  const afterReads = await state();
  assert(
    JSON.stringify(afterReads.progress) === JSON.stringify(afterShort.progress),
    "Resume consumer reads wrote progress",
  );
  assert(
    afterReads.opens.length === afterShort.opens.length,
    "Resume consumer reads wrote opens",
  );
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto("http://localhost:3107/story/p07-proof-manga/chapter/53");
  const chapterSelector = page
    .getByRole("button", { name: "الفصل:", exact: true })
    .first();
  await chapterSelector.waitFor();
  await chapterSelector.click();
  await page.getByRole("option", { name: "53", exact: true }).waitFor();
  await page.keyboard.press("Escape");
  assert(
    await chapterSelector.evaluate((node) => node === document.activeElement),
    "Escape lost trigger focus",
  );
  await page
    .getByRole("button", { name: "صفحة فصول أكثر", exact: true })
    .first()
    .click();
  await chapterSelector.press("ArrowDown");
  await page.getByRole("option", { name: "55", exact: true }).waitFor();
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await page.waitForURL("**/chapter/55");
  const lastChapter = page.url();
  await page.goto("http://localhost:3107/story/p07-proof-novel/chapter/56");
  await page
    .getByRole("button", { name: "صفحة فصول أكثر", exact: true })
    .click();
  const native = page.getByRole("combobox", { name: "اختيار الفصل" });
  await native.locator('option[value="54"]').waitFor({ state: "attached" });
  await native.selectOption("54");
  await page.waitForURL("**/chapter/54");
  const textChapter = page.url();
  const noAds = await page.evaluate(
    () =>
      document.querySelectorAll(
        '[data-ad-slot],ins.adsbygoogle,script[src*="googlesyndication"],iframe[src*="doubleclick"]',
      ).length === 0,
  );
  assert(noAds, "Reader advertisement DOM");
  await cdp.detach();
  return {
    displayFailure: {
      earlyOpenDelta: failed.opens.length - before.opens.length,
      recoveredOpenDelta: recovered.opens.length - before.opens.length,
    },
    shortContent: {
      percentage: acknowledgement.data.progress.percentage,
      completed: true,
    },
    threeConsumers: {
      detail: expected,
      library: expected,
      dashboard: expected,
      progressWrites: 0,
      openWrites: 0,
    },
    selectors: {
      illustrated: lastChapter,
      text: textChapter,
      keyboardEscapeFocus: true,
    },
    noAds,
  };
};
