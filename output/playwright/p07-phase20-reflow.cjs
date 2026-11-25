async (page) => {
  const assert = (ok, message) => {
    if (!ok) throw new Error(message);
  };
  const results = [];
  await page.unrouteAll({ behavior: "ignoreErrors" });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 20,
    downloadThroughput: 10485760,
    uploadThroughput: 1048576,
    connectionType: "wifi",
  });
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto("http://localhost:3107/story/p07-proof-manga/chapter/01");
  let writes = 0,
    opens = 0;
  const listener = (r) => {
    if (r.method() === "PUT" && r.url().includes("/progress")) writes++;
    if (r.method() === "POST" && r.url().endsWith("/opens")) opens++;
  };
  page.on("request", listener);
  for (const mode of ["full", "single"]) {
    if (mode === "single") {
      await page
        .getByRole("button", { name: "الوضع:", exact: true })
        .last()
        .click();
      await page
        .getByRole("option", { name: "صورة واحدة", exact: true })
        .click();
      await page.waitForFunction(
        () =>
          document.querySelectorAll("#readerarea [data-reader-page]").length ===
          1,
      );
      let current = await page
        .locator("#readerarea [data-reader-page]")
        .getAttribute("data-reader-page");
      while (Number(current) !== 24) {
        const next = Number(current) + (Number(current) > 24 ? -1 : 1);
        await page
          .locator("#readerarea")
          .getByRole("button", {
            name: Number(current) > 24 ? "السابق" : "التالي",
            exact: true,
          })
          .click();
        await page.locator(`[data-reader-page="${next}"]`).waitFor();
        current = String(next);
      }
    } else
      await page.locator('[data-reader-page="24"]').scrollIntoViewIfNeeded();
    await page.waitForFunction(() => {
      const img = document.querySelector('[data-reader-page="24"] img');
      return img?.complete && img.naturalWidth > 0;
    });
    await page.evaluate(() => {
      const r = document
        .querySelector('[data-reader-page="24"]')
        .getBoundingClientRect();
      window.scrollTo({
        top: scrollY + r.top + r.height * 0.8 - innerHeight,
        behavior: "instant",
      });
    });
    await page.waitForTimeout(2000);
    const baselineWrites = writes,
      baselineOpens = opens;
    for (const [width, height] of [
      [390, 600],
      [980, 700],
      [1366, 900],
    ]) {
      const before = await page
        .locator('[data-reader-page="24"]')
        .evaluate((el) => {
          const r = el.getBoundingClientRect();
          return (innerHeight - r.top) / r.height;
        });
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(1500);
      const after = await page
        .locator('[data-reader-page="24"]')
        .evaluate((el) => {
          const r = el.getBoundingClientRect();
          return {
            fraction: (innerHeight - r.top) / r.height,
            height: r.height,
            top: r.top,
          };
        });
      assert(
        Math.abs(after.fraction - before) * after.height <= 1,
        `Lost ${mode} useful point`,
      );
      assert(
        writes === baselineWrites && opens === baselineOpens,
        "Resize generated a save/open",
      );
      results.push({
        mode,
        width,
        height,
        before,
        after,
        resizeWrites: writes - baselineWrites,
        resizeOpens: opens - baselineOpens,
      });
    }
    await page.waitForTimeout(5000);
    assert(
      writes === baselineWrites && opens === baselineOpens,
      "Delayed resize command appeared",
    );
  }
  await page.screenshot({ path: "output/playwright/p07-phase20-reflow.png" });
  page.off("request", listener);
  await page.goto("http://localhost:3107/dashboard");
  await page.waitForFunction(() => window.__p07.ledger.size === 0);
  await cdp.detach();
  return {
    results,
    negativeObservationMs: 5000,
    remainingURLs: await page.evaluate(() => window.__p07.ledger.size),
  };
};
