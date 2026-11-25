async (page) => {
  const assert = (condition, message) => {
    if (!condition) throw new Error(message);
  };
  const results = [];
  await page.unrouteAll({ behavior: "ignoreErrors" });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  for (const [index, constrained, reduced] of [
    [0, false, false],
    [1, true, false],
    [2, false, true],
    [3, true, true],
  ]) {
    await page.addInitScript((constrained) => {
      Object.defineProperty(navigator, "connection", {
        configurable: true,
        value: Object.assign(new EventTarget(), {
          effectiveType: constrained ? "2g" : "4g",
          saveData: constrained,
        }),
      });
    }, constrained);
    await page.emulateMedia({
      reducedMotion: reduced ? "reduce" : "no-preference",
    });
    await cdp.send("Network.emulateNetworkConditions", {
      offline: false,
      latency: 30,
      downloadThroughput: constrained ? 262144 : 4194304,
      uploadThroughput: 524288,
      connectionType: constrained ? "cellular2g" : "wifi",
    });
    await page.request.post("http://127.0.0.1:4101/progress-clear", {
      data: {},
    });
    await page.goto("http://localhost:3107/dashboard");
    let release, signal;
    const gate = new Promise((resolve) => {
      release = resolve;
    });
    const started = new Promise((resolve) => {
      signal = resolve;
    });
    const pattern =
      "**/reader/works/p07-proof-manga/chapters/11/pages/*/content*";
    let first = true;
    let staleStatus;
    const delivery = [];
    await page.route(pattern, async (route) => {
      if (!first) {
        await route.continue();
        return;
      }
      first = false;
      signal(route.request().url());
      await gate;
      const response = await route.fetch();
      staleStatus = response.status();
      assert(staleStatus === 409, "Old descriptor bytes were delivered");
      const body = await response.json();
      assert(body.code === "READER_CONTENT_CHANGED", "Wrong conflict code");
      assert(
        !JSON.stringify(body).includes("relativeKey"),
        "Private storage leaked",
      );
      await route.fulfill({ response });
    });
    const observed = (response) => {
      if (response.url().includes("/chapters/11/pages/"))
        delivery.push({ url: response.url(), status: response.status() });
    };
    page.on("response", observed);
    await page.goto("http://localhost:3107/story/p07-proof-manga/chapter/11");
    const oldUrl = await started;
    const previousAssetId = new URL(oldUrl).searchParams.get("assetId");
    assert(previousAssetId !== null, "Descriptor asset was not sent");
    const replacementResponse = await page.request.post(
      "http://127.0.0.1:4102/replace-page",
      { data: { chapterNumber: 11, assetIndex: index + 3 } },
    );
    assert(replacementResponse.ok(), "P04 edit failed");
    const replacement = await replacementResponse.json();
    assert(
      replacement.previousAssetId === previousAssetId,
      "Edited another binding",
    );
    assert(
      oldUrl.includes(replacement.retainedPageId),
      "P04 did not retain the page ID",
    );
    release();
    await page.getByText("تعذر تحميل صفحة الفصل.", { exact: true }).waitFor();
    const beforeRetry = await (
      await page.request.get("http://127.0.0.1:4101/state")
    ).json();
    const fixture = await (
      await page.request.get("http://127.0.0.1:4102/fixture")
    ).json();
    const chapterId = fixture.manga.chapters[5];
    const actorId = fixture.users[2].id;
    assert(
      !beforeRetry.progress.some(
        (row) => row.chapterId === chapterId && row.userId === actorId,
      ),
      "Failed page advanced progress",
    );
    const opens = beforeRetry.opens.filter(
      (row) => row.chapterId === chapterId && row.userId === actorId,
    ).length;
    await page
      .getByRole("button", { name: "إعادة المحاولة", exact: true })
      .click();
    await page.waitForFunction(() => {
      const image = document.querySelector('[data-reader-page="0"] img');
      return image?.complete && image.naturalWidth > 0;
    });
    assert(
      delivery.some(
        (item) =>
          item.status === 200 &&
          new URL(item.url).searchParams.get("assetId") === replacement.assetId,
      ),
      "Retry did not use the new descriptor binding",
    );
    await page
      .waitForResponse(
        (response) =>
          response.request().method() === "POST" &&
          response.url().endsWith("/chapters/11/opens"),
        { timeout: 5000 },
      )
      .catch((error) => {
        if (error.name !== "TimeoutError") throw error;
      });
    const after = await (
      await page.request.get("http://127.0.0.1:4101/state")
    ).json();
    assert(
      after.opens.filter(
        (row) => row.chapterId === chapterId && row.userId === actorId,
      ).length ===
        opens + 1,
      "Retry changed intentional visit identity",
    );
    await page.unroute(pattern);
    page.off("response", observed);
    await page
      .getByRole("link", { name: "تفاصيل العمل", exact: true })
      .first()
      .click();
    await page.waitForFunction(() => window.__p07.ledger.size === 0);
    results.push({
      constrained,
      reduced,
      retainedPageId: replacement.retainedPageId,
      staleStatus,
      matchingAsset: replacement.assetId,
      resourceCleanup: true,
      opens: 1,
    });
  }
  return { retainedPageBinding: results };
};
