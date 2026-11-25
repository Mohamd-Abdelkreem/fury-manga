async (page) => {
  const assert = (condition, message) => {
    if (!condition) throw new Error(message);
  };
  const focus = async () => {
    const blank = await page.context().newPage();
    await blank.bringToFront();
    await page.waitForFunction(
      () => document.visibilityState === "hidden",
      null,
      { polling: 100 },
    );
    await page.bringToFront();
    await blank.close();
  };
  const ads = [];
  const watch = (request) => {
    if (
      /googlesyndication|doubleclick\.net|adservice\.google|adblock/i.test(
        request.url(),
      )
    )
      ads.push(request.url());
  };
  page.on("request", watch);
  await page.bringToFront();
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const errors = {};
  const errorReply = async (route, status, code) =>
    route.fulfill({
      status,
      contentType: "application/json",
      body: JSON.stringify({
        success: false,
        statusCode: status,
        code,
        message: "Controlled local proof response",
        requestId: crypto.randomUUID(),
        timestamp: new Date().toISOString(),
        path: new URL(route.request().url()).pathname,
      }),
    });
  const descriptorUrl = "**/reader/works/p07-proof-manga/chapters/1";
  const progressUrl = "**/reader/works/p07-proof-manga/chapters/1/progress";
  let heldPageId, releaseImage, imageSeen, imageSettled;
  const imageGate = new Promise((resolve) => (releaseImage = resolve)),
    imageStarted = new Promise((resolve) => (imageSeen = resolve)),
    imageFinished = new Promise((resolve) => (imageSettled = resolve));
  let heldOnce = false,
    oldImageStatus;
  await page.route(descriptorUrl, async (route) => {
    const response = await route.fetch();
    if (response.status() !== 200) {
      await route.fulfill({ response });
      return;
    }
    const descriptor = await response.json();
    heldPageId = descriptor.data.content.pages[3].pageId;
    await route.fulfill({ response });
  });
  const imageRoute =
    "**/reader/works/p07-proof-manga/chapters/1/pages/*/content*";
  await page.route(imageRoute, async (route) => {
    if (heldOnce || !route.request().url().includes(heldPageId)) {
      await route.continue();
      return;
    }
    heldOnce = true;
    const response = await route.fetch();
    await response.body();
    oldImageStatus = response.status();
    imageSeen();
    await imageGate;
    try {
      await route.fulfill({ response });
    } catch (error) {
      if (!/handled|closed|intercept|abort|cancel/i.test(String(error)))
        throw error;
    } finally {
      imageSettled();
    }
  });
  let releaseProgress, progressSeen;
  const gate = new Promise((resolve) => (releaseProgress = resolve)),
    started = new Promise((resolve) => (progressSeen = resolve));
  await page.route(progressUrl, async (route) => {
    if (route.request().method() !== "GET") {
      await route.continue();
      return;
    }
    progressSeen();
    await gate;
    await route.continue();
  });
  await page.goto("http://localhost:3107/story/p07-proof-manga/chapter/01");
  await started;
  const loadingBox = await page.locator("#readerarea").boundingBox();
  assert(
    loadingBox.height >= 400,
    "Loading feedback collapsed before progress admission",
  );
  assert(
    (await page.locator("[data-reader-page] img").count()) === 0,
    "Unknown progress rendered an observing reader",
  );
  assert(
    (await page.locator("[data-ad-slot],ins.adsbygoogle").count()) === 0,
    "Ads in loading",
  );
  releaseProgress();
  await page.locator('[data-reader-page="0"] img').waitFor();
  await page.unroute(progressUrl);
  await page
    .locator('[data-reader-page="0"]')
    .evaluate((element) =>
      element.scrollIntoView({ behavior: "instant", block: "start" }),
    );
  await page.waitForFunction(() => {
    const img = document.querySelector('[data-reader-page="0"] img');
    return img?.complete && img.naturalWidth > 0;
  });
  await imageStarted;
  await page.unroute(descriptorUrl);
  const currentUrl = await page
    .locator('[data-reader-page="0"] img')
    .getAttribute("src");
  await page.route(descriptorUrl, (route) =>
    errorReply(route, 503, "SERVICE_UNAVAILABLE"),
  );
  const transient = page.waitForResponse(
    (response) =>
      response.url().endsWith("/reader/works/p07-proof-manga/chapters/1") &&
      response.status() === 503,
  );
  await focus();
  await transient;
  assert(
    (await page.locator('[data-reader-page="0"] img').getAttribute("src")) ===
      currentUrl,
    "Transient refresh retired known content",
  );
  errors.recoverableRetained = true;
  await page.unroute(descriptorUrl);
  const withdrawn = await page.request.post("http://127.0.0.1:4101/withdraw", {
    data: { withdrawn: true },
  });
  assert(withdrawn.ok(), "Could not withdraw the isolated Work");
  const denial = page.waitForResponse(
    (response) =>
      response.url().endsWith("/reader/works/p07-proof-manga/chapters/1") &&
      response.status() === 404,
  );
  await focus();
  await denial;
  await page
    .getByRole("heading", { name: "الفصل غير موجود", exact: true })
    .waitFor();
  await page.waitForFunction(() => window.__p07.ledger.size === 0);
  const retiredCreated = await page.evaluate(
    () => window.__p07.metrics.created,
  );
  releaseImage();
  await imageFinished;
  await page.unroute(imageRoute);
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      ),
  );
  assert(
    (await page.evaluate(() => window.__p07.ledger.size)) === 0,
    "Late image success recovered denied resources",
  );
  assert(
    (await page.evaluate(() => window.__p07.metrics.created)) ===
      retiredCreated,
    "Late image success created an obsolete URL",
  );
  errors.pendingWithdrawnImageStatus = oldImageStatus;
  errors.obsoleteUrlsCreated = 0;
  errors.deniedPrivateImages = await page
    .locator("[data-reader-page] img")
    .count();
  assert(
    errors.deniedPrivateImages === 0,
    "Private display survived current denial",
  );
  await page.route(descriptorUrl, (route) =>
    errorReply(route, 503, "SERVICE_UNAVAILABLE"),
  );
  const afterDenial = page.waitForResponse(
    (response) =>
      response.url().endsWith("/reader/works/p07-proof-manga/chapters/1") &&
      response.status() === 503,
  );
  await focus();
  await afterDenial;
  assert(
    (await page.locator("[data-reader-page] img").count()) === 0,
    "503 recovered denial",
  );
  await page.unroute(descriptorUrl);
  await page.request.post("http://127.0.0.1:4101/withdraw", {
    data: { withdrawn: false },
  });
  const recovered = page.waitForResponse(
    (response) =>
      response.url().endsWith("/reader/works/p07-proof-manga/chapters/1") &&
      response.status() === 200,
  );
  await focus();
  await recovered;
  await page.locator('[data-reader-page="0"] img').waitFor();
  errors.newerAuthorityRecovered = true;
  for (const [slug, number] of [
    ["p07-proof-manga", 999],
    ["p07-proof-novel", 999],
  ]) {
    await page.goto(`http://localhost:3107/story/${slug}/chapter/${number}`);
    await page
      .getByRole("heading", { name: "الفصل غير موجود", exact: true })
      .waitFor();
    assert(
      (await page
        .locator(
          "article,[data-reader-page] img,[data-ad-slot],ins.adsbygoogle",
        )
        .count()) === 0,
      "Unavailable reader disclosed content or ads",
    );
  }
  const textDescriptor = "**/reader/works/p07-proof-novel/chapters/4";
  await page.route(textDescriptor, (route) =>
    errorReply(route, 503, "SERVICE_UNAVAILABLE"),
  );
  await page.goto("http://localhost:3107/story/p07-proof-novel/chapter/04");
  await page
    .getByRole("heading", { name: "تعذّر عرض الفصل", exact: true })
    .waitFor();
  assert(
    (await page.locator("article,[data-ad-slot],ins.adsbygoogle").count()) ===
      0,
    "Failed text reader disclosed body or ads",
  );
  await page.unroute(textDescriptor);
  await page
    .getByRole("button", { name: "إعادة المحاولة", exact: true })
    .click();
  await page.locator("article").waitFor();
  errors.textRetryRecovered = true;
  assert(ads.length === 0, "Advertising or detector network");
  page.off("request", watch);
  return {
    unknownProgressImages: 0,
    errors,
    unavailableBothReaders: true,
    adProviderOrDetectorRequests: ads.length,
    readerAdDom: 0,
  };
};
