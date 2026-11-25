async (page) => {
  const assert = (ok, message) => {
    if (!ok) throw new Error(message);
  };
  const waitForActualBudget = async () => {
    while (true) {
      const response = await page.request.get(
        "http://127.0.0.1:4000/api/v1/reader/works/p07-proof-manga/chapters/1/progress",
      );
      const budget = /r=(\d+); t=(\d+)/.exec(
        response.headers()["ratelimit"] ?? "",
      );
      assert(budget, "Missing actual rate-limit guidance");
      if (Number(budget[1]) >= 80) return;
      await page.waitForTimeout(Math.min(Number(budget[2]) + 1, 60) * 1000);
    }
  };
  await waitForActualBudget();
  await page.bringToFront();
  await page.unrouteAll({ behavior: "ignoreErrors" });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 10,
    downloadThroughput: 10485760,
    uploadThroughput: 1048576,
    connectionType: "wifi",
  });
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "connection", {
      configurable: true,
      value: Object.assign(new EventTarget(), {
        effectiveType: "4g",
        saveData: false,
      }),
    }),
  );
  await page.request.post("http://127.0.0.1:4101/progress-clear", { data: {} });
  const denial = [];
  for (const [type, slug, number] of [
    ["manga", "p07-proof-manga", 1],
    ["novel", "p07-proof-novel", 2],
  ]) {
    await page.goto(`http://localhost:3107/story/${slug}/chapter/${number}`);
    if (type === "manga")
      await page.waitForFunction(() => {
        const i = document.querySelector('[data-reader-page="0"] img');
        return i?.complete && i.naturalWidth > 0;
      });
    else await page.locator("article").waitFor();
    let descriptorSeen, releaseDescriptor, releaseProgress;
    const seen = new Promise((resolve) => (descriptorSeen = resolve)),
      descriptorGate = new Promise((resolve) => (releaseDescriptor = resolve)),
      progressGate = new Promise((resolve) => (releaseProgress = resolve));
    const descriptorUrl = `**/reader/works/${slug}/chapters/${number}`;
    const progressUrl = descriptorUrl + "/progress";
    await page.route(descriptorUrl, async (route) => {
      const response = await route.fetch();
      assert(
        response.status() === 200,
        "Descriptor was not admitted before withdrawal",
      );
      descriptorSeen();
      await descriptorGate;
      await route.fulfill({ response });
    });
    await page.route(progressUrl, async (route) => {
      if (route.request().method() !== "GET") {
        await route.continue();
        return;
      }
      await progressGate;
      await route.continue();
    });
    const blank = await page.context().newPage();
    await blank.bringToFront();
    await page.waitForFunction(
      () => document.visibilityState === "hidden",
      null,
      { polling: 100 },
    );
    await page.bringToFront();
    await blank.close();
    await seen;
    const withdrawal = await page.request.post(
      "http://127.0.0.1:4102/withdraw",
      { data: { type, withdrawn: true } },
    );
    assert(withdrawal.ok(), "Withdraw failed");
    releaseDescriptor();
    const refused = page.waitForResponse(
      (r) =>
        r.url().endsWith(`/reader/works/${slug}/chapters/${number}/progress`) &&
        r.status() === 404,
    );
    releaseProgress();
    await refused;
    await page
      .getByRole("heading", { name: "الفصل غير موجود", exact: true })
      .waitFor();
    assert(
      (await page.locator("[data-reader-page] img,article").count()) === 0,
      "Denied Chapter stayed rendered",
    );
    if (type === "manga")
      await page.waitForFunction(() => window.__p07.ledger.size === 0);
    await page.unrouteAll({ behavior: "ignoreErrors" });
    await page.request.post("http://127.0.0.1:4102/withdraw", {
      data: { type, withdrawn: false },
    });
    const focus = await page.context().newPage();
    await focus.bringToFront();
    await page.waitForFunction(
      () => document.visibilityState === "hidden",
      null,
      { polling: 100 },
    );
    await page.bringToFront();
    await focus.close();
    await page
      .locator(type === "manga" ? '[data-reader-page="0"] img' : "article")
      .waitFor();
    denial.push({
      type,
      progressStatus: 404,
      protectedDisplayAfterDenial: 0,
      newerDescriptorRecovered: true,
    });
  }
  await waitForActualBudget();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.request.post("http://127.0.0.1:4101/progress-clear", { data: {} });
  await page.goto("http://localhost:3107/story/p07-byte-budget/chapter/01");
  await page.waitForFunction(() => {
    const i = document.querySelector('[data-reader-page="0"] img');
    return i?.complete && i.naturalWidth > 0;
  });
  await page.locator('[data-reader-page="14"]').evaluate((e) =>
    window.scrollTo({
      top: e.getBoundingClientRect().top + window.scrollY + 50,
      behavior: "instant",
    }),
  );
  await page.waitForFunction(() => {
    const i = document.querySelector('[data-reader-page="14"] img');
    return i?.complete && i.naturalWidth > 0;
  });
  await page.waitForFunction(
    () =>
      window.__p07.ledger.size === 16 && window.__p07.metrics.transfers === 0,
  );
  await page.waitForLoadState("networkidle");
  const budget = await page.evaluate(() => {
    let encoded = 0,
      still = 0;
    for (const entry of window.__p07.ledger.values()) {
      if (entry.still) still += entry.bytes;
      else encoded += entry.bytes;
    }
    return {
      encoded,
      still,
      retained: window.__p07.ledger.size,
      peakEncoded: window.__p07.metrics.peakEncoded,
      peakPixels: window.__p07.metrics.peakPixels,
      peakCount: window.__p07.metrics.peakCount,
    };
  });
  assert(
    budget.encoded <= 25165824 && budget.peakEncoded <= 25165824,
    "Reduced static images exceeded encoded cap",
  );
  assert(
    budget.retained === 16 &&
      budget.peakPixels < 32000000 &&
      budget.peakCount < 20,
    "Independent encoded ceiling was not exercised",
  );
  const beforeUrls = await page.evaluate(() => [...window.__p07.ledger.keys()]);
  await page
    .getByRole("link", { name: "تفاصيل العمل", exact: true })
    .first()
    .click();
  await page.waitForFunction(
    (urls) => urls.every((url) => !window.__p07.ledger.has(url)),
    beforeUrls,
  );
  await waitForActualBudget();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  let release, heldSeen;
  const gate = new Promise((resolve) => (release = resolve)),
    held = new Promise((resolve) => (heldSeen = resolve));
  let first = true;
  const path = "**/reader/works/p07-proof-manga/chapters/3/pages/*/content*";
  await page.route(path, async (route) => {
    const response = await route.fetch();
    if (first) {
      first = false;
      heldSeen();
      await gate;
    }
    try {
      await route.fulfill({ response });
    } catch {
      /* The old browser request was deliberately aborted by replacement. */
    }
  });
  await page.goto("http://localhost:3107/story/p07-proof-manga/chapter/03");
  await held;
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.waitForFunction(() => {
    const i = document.querySelector('[data-reader-page="0"] img');
    return i?.complete && i.naturalWidth > 0;
  });
  release();
  await page.unroute(path);
  const transition = await page.evaluate(() => ({
    peak: window.__p07.metrics.peakTransfers,
    active: window.__p07.metrics.transfers,
  }));
  assert(transition.peak <= 2, "Motion transition exceeded transfer cap");
  let releaseTarget, targetSeen;
  const targetGate = new Promise((resolve) => {
      releaseTarget = resolve;
    }),
    targetStarted = new Promise((resolve) => {
      targetSeen = resolve;
    });
  const pendingTarget =
    "**/reader/works/p07-proof-manga/chapters/5/pages/*/content*";
  await page.route(pendingTarget, async (route) => {
    const response = await route.fetch();
    targetSeen();
    await targetGate;
    try {
      await route.fulfill({ response });
    } catch {
      /* retired browser request */
    }
  });
  await page
    .getByRole("button", { name: "التالي", exact: true })
    .first()
    .click();
  await page.waitForURL("**/chapter/05");
  await targetStarted;
  await page
    .getByRole("button", { name: "التالي", exact: true })
    .first()
    .click();
  await page.waitForURL("**/chapter/07");
  await page.waitForFunction(() => {
    const i = document.querySelector('[data-reader-page="0"] img');
    return i?.complete && i.naturalWidth > 0;
  });
  releaseTarget();
  await page.unroute(pendingTarget);
  const exitUrls = await page.evaluate(() => [...window.__p07.ledger.keys()]);
  await page
    .getByRole("link", { name: "تفاصيل العمل", exact: true })
    .first()
    .click();
  await page.waitForFunction(
    (urls) =>
      urls.every((url) => !window.__p07.ledger.has(url)) &&
      window.__p07.metrics.transfers === 0,
    exitUrls,
  );
  await cdp.detach();
  return {
    denial,
    independentByteCeiling: budget,
    pendingMotionTransition: transition,
    pendingTargetTransition: true,
    obsoleteReaderUrlsAfterExit: 0,
  };
};
