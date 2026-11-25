async (page) => {
  const requests = [],
    running = new Set(),
    pending = [];
  let peak = 0;
  const image = (req) =>
    req.method() === "GET" && /\/pages\/[^/]+\/content/.test(req.url());
  const start = (req) => {
    if (image(req)) {
      running.add(req);
      peak = Math.max(peak, running.size);
    }
  };
  const finish = (req) => {
    if (!image(req)) return;
    running.delete(req);
    pending.push(
      (async () => {
        const response = await req.response();
        requests.push({
          asset: req.url().split("/").at(-2),
          status: response?.status(),
          sizes: await req.sizes(),
          timing: req.timing(),
        });
      })(),
    );
  };
  const fail = (req) => {
    running.delete(req);
  };
  page.on("request", start);
  page.on("requestfinished", finish);
  page.on("requestfailed", fail);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 120,
    downloadThroughput: 1572864,
    uploadThroughput: 524288,
    connectionType: "wifi",
  });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "connection", {
      configurable: true,
      value: Object.assign(new EventTarget(), {
        effectiveType: "4g",
        saveData: false,
      }),
    });
  });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.request.post("http://127.0.0.1:4101/progress-clear", { data: {} });
  await page.goto("http://localhost:3107/story/p07-proof-manga/chapter/01");
  await page.locator('[data-reader-page="0"]').waitFor();
  await page.locator('[data-reader-page="0"]').scrollIntoViewIfNeeded();
  await page.waitForFunction(() => window.__p07?.metrics.firstUseful !== null);
  await page.waitForFunction(
    () =>
      window.__p07.ledger.size >= 10 && window.__p07.metrics.transfers === 0,
    null,
    { timeout: 30000 },
  );
  const initialWindow = await page.evaluate(() => window.__p07.ledger.size);
  const boundaries = [];
  for (const index of [4, 9, 24, 31, 2, 0]) {
    const time = Date.now();
    await page
      .locator(`[data-reader-page="${index}"]`)
      .scrollIntoViewIfNeeded();
    await page.waitForFunction(
      (index) => {
        const img = document.querySelector(`[data-reader-page="${index}"] img`);
        return (
          img?.complete &&
          img.naturalWidth > 0 &&
          getComputedStyle(img).opacity === "1"
        );
      },
      index,
      { timeout: 30000 },
    );
    boundaries.push({ page: index + 1, stallMs: Date.now() - time });
    if (index === 4) {
      await page.waitForFunction(
        () =>
          window.__p07.ledger.size >= 18 &&
          window.__p07.metrics.transfers === 0,
        null,
        { timeout: 30000 },
      );
      boundaries.at(-1).retainedAfterExtension = await page.evaluate(
        () => window.__p07.ledger.size,
      );
    }
  }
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
  for (let index = 0; index < 4; index++) {
    await page.evaluate(
      () => new Promise((resolve) => setTimeout(resolve, 130)),
    );
    frames.push(
      (
        await page.screenshot({
          clip,
          animations: "disabled",
          path: `output/playwright/p07-phase19-moving-frame-${String(index)}.png`,
        })
      ).toString("base64"),
    );
  }
  const frameChange = new Set(frames).size > 1;
  const metrics = await page.evaluate(() => ({
    ...window.__p07.metrics,
    active: window.__p07.ledger.size,
    overflow: document.documentElement.scrollWidth > innerWidth,
    ads: document.querySelectorAll(
      '[data-ad-slot],ins.adsbygoogle,iframe[src*="doubleclick"],script[src*="googlesyndication"]',
    ).length,
  }));
  await page.screenshot({
    path: "output/playwright/p07-phase19-after-reader-wide.png",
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
  await Promise.all(pending);
  page.off("request", start);
  page.off("requestfinished", finish);
  page.off("requestfailed", fail);
  await cdp.detach();
  if (
    metrics.peakTransfers > 2 ||
    metrics.peakCount > 20 ||
    metrics.peakEncoded > 25165824 ||
    metrics.peakPixels > 32000000 ||
    !frameChange ||
    teardown.created !== teardown.revoked ||
    metrics.ads !== 0
  )
    throw new Error(JSON.stringify({ peak, metrics, frameChange, teardown }));
  return {
    case: "ordinary-continuous",
    initialWindow,
    network: { latencyMs: 120, bytesPerSecond: 1572864, peak, requests },
    boundaries,
    metrics,
    frameChange,
    teardown,
  };
};
