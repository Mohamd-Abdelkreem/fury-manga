async (page) => {
  const assert = (condition, message) => {
    if (!condition) throw new Error(message);
  };
  const fixture = await (
    await page.request.get("http://127.0.0.1:4102/fixture")
  ).json();
  const actorId = fixture.users[1].id;
  const results = [];
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 0,
    downloadThroughput: -1,
    uploadThroughput: -1,
    connectionType: "wifi",
  });
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "connection", {
      configurable: true,
      value: Object.assign(new EventTarget(), {
        effectiveType: "4g",
        saveData: false,
      }),
    }),
  );
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.setViewportSize({ width: 1366, height: 900 });
  for (const [type, slug, number] of [
    ["illustrated", "p07-proof-manga", 13],
    ["text", "p07-proof-novel", 2],
  ]) {
    await page.unrouteAll({ behavior: "ignoreErrors" });
    await page.request.post("http://127.0.0.1:4101/progress-clear", {
      data: {},
    });
    const progressPath = `/reader/works/${slug}/chapters/${number}/progress`;
    const descriptorPath = `/reader/works/${slug}/chapters/${number}`;
    const firstSave = page.waitForResponse(
      (response) =>
        response.request().method() === "PUT" &&
        response.url().endsWith(progressPath),
    );
    await page.goto(`http://localhost:3107/story/${slug}/chapter/${number}`);
    await firstSave;
    const completion = page.waitForResponse(
      (response) =>
        response.request().method() === "PUT" &&
        response.url().endsWith(progressPath),
    );
    if (type === "text")
      await page.locator("article > p").last().scrollIntoViewIfNeeded();
    else
      await page.locator('[data-reader-page="0"]').evaluate((element) =>
        window.scrollTo({
          top:
            element.getBoundingClientRect().bottom +
            window.scrollY -
            window.innerHeight,
          behavior: "instant",
        }),
      );
    const prior = (await (await completion).json()).data.progress;
    assert(prior.completedAt !== null, "Fixture did not complete old content");
    const edited = await page.request.post(
      type === "text"
        ? "http://127.0.0.1:4101/edit-text"
        : "http://127.0.0.1:4102/replace-page",
      { data: type === "text" ? {} : { chapterNumber: number, assetIndex: 9 } },
    );
    assert(edited.ok(), "Content edit failed");
    let releaseRead, releaseSave, seenSave;
    const readGate = new Promise((resolve) => {
      releaseRead = resolve;
    });
    const saveGate = new Promise((resolve) => {
      releaseSave = resolve;
    });
    const saveStarted = new Promise((resolve) => {
      seenSave = resolve;
    });
    let readAborted = false;
    await page.route("**" + progressPath, async (route) => {
      if (route.request().method() === "GET") {
        await readGate;
        try {
          await route.continue();
        } catch (error) {
          if (!/handled|closed|intercept|abort|cancel/i.test(String(error)))
            throw error;
          readAborted = true;
        }
      } else {
        seenSave(route.request().postDataJSON());
        await saveGate;
        const response = await route.fetch();
        await route.fulfill({ response });
      }
    });
    const descriptor = page.waitForResponse(
      (response) =>
        response.url().endsWith(descriptorPath) && response.status() === 200,
    );
    const blank = await page.context().newPage();
    await blank.bringToFront();
    await page.waitForFunction(() => document.visibilityState === "hidden");
    await page.bringToFront();
    await blank.close();
    const current = (await (await descriptor).json()).data;
    const notice = page.getByRole("status", { name: "تغيّر موضع القراءة" });
    await notice.waitFor();
    assert(
      (await notice.innerText()).includes(
        "إكمال الفصل السابق محفوظ؛ لا يعني ذلك قراءة المحتوى الجديد.",
      ),
      "Cached completion lost qualification",
    );
    const command = await saveStarted;
    assert(
      command.expectedVersion === prior.version &&
        command.contentToken === current.contentToken,
      "Fallback save lost its original base/current descriptor",
    );
    const pendingState = await (
      await page.request.get("http://127.0.0.1:4101/state")
    ).json();
    assert(
      pendingState.progress.find(
        (row) => row.chapterId === prior.chapterId && row.userId === actorId,
      ).version === prior.version,
      "Positioning wrote before eligible display acknowledgement",
    );
    const savedResponse = page.waitForResponse(
      (response) =>
        response.url().endsWith(progressPath) &&
        response.request().method() === "PUT",
    );
    releaseSave();
    const saved = (await (await savedResponse).json()).data.progress;
    assert(
      saved.chapterId === prior.chapterId &&
        saved.version === prior.version + 1 &&
        saved.anchorStatus === "valid",
      "Invalid current-content acknowledgement",
    );
    await notice.waitFor({ state: "detached" });
    releaseRead();
    await page.unrouteAll({ behavior: "ignoreErrors" });
    results.push({
      type,
      descriptorFirst: true,
      oldCachedAnchor: "valid",
      priorVersion: prior.version,
      acknowledgedVersion: saved.version,
      truthfulBeforeAck: true,
      clearedAfterNewValidAck: true,
      delayedReadAborted: readAborted,
    });
    await page.goto("http://localhost:3107/dashboard");
  }
  return { descriptorFirstFallback: results };
};
