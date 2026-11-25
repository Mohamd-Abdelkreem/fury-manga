async (page) => {
  await page.bringToFront();
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 180,
    downloadThroughput: 524288,
    uploadThroughput: 262144,
    connectionType: "cellular3g",
  });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "connection", {
      configurable: true,
      value: Object.assign(new EventTarget(), {
        effectiveType: "3g",
        saveData: true,
      }),
    });
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.request.post("http://127.0.0.1:4101/progress-clear", { data: {} });
  await page.goto("http://localhost:3107/story/p07-proof-manga/chapter/01");
  await page.locator('[data-reader-page="0"]').waitFor({ state: "attached" });
  await page.locator('[data-reader-page="0"]').scrollIntoViewIfNeeded();
  const geometry = await page.locator('[data-reader-page="2"]').boundingBox();
  await page.waitForFunction(
    () => window.__p07.ledger.size >= 5 && window.__p07.metrics.transfers === 0,
    null,
    { timeout: 30000 },
  );
  const initialWindow = await page.evaluate(() => window.__p07.ledger.size);
  const started = Date.now();
  await page.locator('[data-reader-page="2"]').evaluate((element) =>
    window.scrollTo({
      top: element.getBoundingClientRect().top + window.scrollY,
      behavior: "instant",
    }),
  );
  await page.waitForFunction(() => {
    const img = document.querySelector('[data-reader-page="2"] img');
    return img?.complete && img.naturalWidth > 0;
  });
  const boundaryStallMs = Date.now() - started;
  await page.waitForFunction(
    () =>
      window.__p07.ledger.size >= 10 && window.__p07.metrics.transfers === 0,
    null,
    { timeout: 30000 },
  );
  const after = await page.locator('[data-reader-page="2"]').boundingBox();
  const stableHeight = Math.abs(geometry.height - after.height) < 0.5;
  await page.locator('[data-reader-page="1"]').scrollIntoViewIfNeeded();
  const animated = page.locator('[data-reader-page="1"] img');
  await animated.waitFor();
  await page.waitForFunction(() =>
    (() => {
      const img = document.querySelector('[data-reader-page="1"] img');
      return img?.naturalWidth > 0 && getComputedStyle(img).opacity === "1";
    })(),
  );
  const artwork = await animated.boundingBox();
  const clip = {
    x: artwork.x + 16,
    y: Math.max(artwork.y + 16, 16),
    width: Math.min(artwork.width - 40, 300),
    height: Math.min(artwork.height - 40, 300),
  };
  const frames = [];
  for (let i = 0; i < 3; i++) {
    await page.evaluate(
      () => new Promise((resolve) => setTimeout(resolve, 150)),
    );
    frames.push(
      (
        await page.screenshot({
          clip,
          animations: "disabled",
          path: `output/playwright/p07-phase19-still-frame-${String(i)}.png`,
        })
      ).toString("base64"),
    );
  }
  const still = new Set(frames).size === 1;
  const metrics = await page.evaluate(() => ({
    ...window.__p07.metrics,
    active: window.__p07.ledger.size,
    overflow: document.documentElement.scrollWidth > innerWidth,
    ads: document.querySelectorAll(
      '[data-ad-slot],ins.adsbygoogle,iframe[src*="doubleclick"],script[src*="googlesyndication"]',
    ).length,
  }));
  await page.screenshot({
    path: "output/playwright/p07-phase19-after-reader-narrow.png",
  });
  await page
    .getByRole("link", { name: "تفاصيل العمل", exact: true })
    .first()
    .click();
  await page.waitForURL("**/story/p07-proof-manga");
  await page.waitForFunction(() => window.__p07.ledger.size === 0);
  const teardown = await page.evaluate(() => ({
    created: window.__p07.metrics.created,
    revoked: window.__p07.metrics.revoked,
    active: window.__p07.ledger.size,
  }));
  await cdp.detach();
  if (
    metrics.peakTransfers > 1 ||
    metrics.peakCount > 20 ||
    metrics.peakEncoded > 100663296 ||
    metrics.peakPixels > 32000000 ||
    !still ||
    !stableHeight ||
    metrics.overflow ||
    metrics.ads ||
    teardown.created !== teardown.revoked
  )
    throw new Error(JSON.stringify({ metrics, still, stableHeight, teardown }));
  return {
    case: "constrained-reduced",
    latencyMs: 180,
    bytesPerSecond: 524288,
    initialWindow,
    boundaryStallMs,
    stableHeight,
    geometryHeight: geometry.height,
    afterHeight: after.height,
    still,
    metrics,
    teardown,
  };
};
