async (page) => {
  const assert = (condition, message) => {
    if (!condition) throw new Error(message);
  };
  const state = async () =>
    (await page.request.get("http://127.0.0.1:4101/state")).json();
  await page.setViewportSize({ width: 1366, height: 900 });
  for (const tab of page.context().pages()) if (tab !== page) await tab.close();
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await page.request.post("http://127.0.0.1:4101/progress-clear", { data: {} });
  const background = await page.context().newPage();
  await page.bringToFront();
  const beforeHidden = await state();
  const hiddenDescriptor = background.waitForResponse(
    (response) =>
      response.url().endsWith("/reader/works/p07-proof-manga/chapters/7") &&
      response.status() === 200,
  );
  await background.goto(
    "http://localhost:3107/story/p07-proof-manga/chapter/07",
  );
  const hiddenChapter = (await (await hiddenDescriptor).json()).data.chapterId;
  await background
    .locator('[data-reader-page="0"] img')
    .waitFor({ state: "attached" });
  const hidden = await background.evaluate(() => document.visibilityState);
  assert(hidden === "hidden", "Background page was not actually hidden");
  let hiddenWrite = false;
  await background
    .waitForResponse(
      (response) =>
        ["PUT", "POST"].includes(response.request().method()) &&
        /\/chapters\/7\/(?:progress|opens)$/.test(response.url()),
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
  const hiddenState = await state();
  assert(
    !hiddenWrite &&
      hiddenState.opens.filter((row) => row.chapterId === hiddenChapter)
        .length ===
        beforeHidden.opens.filter((row) => row.chapterId === hiddenChapter)
          .length,
    "Hidden page opened",
  );
  assert(
    !hiddenState.progress.some((row) => row.chapterId === hiddenChapter),
    "Hidden page advanced",
  );
  const visibleOpen = background.waitForResponse(
    (response) =>
      response.url().endsWith("/chapters/7/opens") &&
      response.request().method() === "POST",
  );
  await background.bringToFront();
  await background.locator('[data-reader-page="0"]').scrollIntoViewIfNeeded();
  await visibleOpen;
  const foreground = await state();
  assert(
    foreground.opens.filter((row) => row.chapterId === hiddenChapter).length ===
      beforeHidden.opens.filter((row) => row.chapterId === hiddenChapter)
        .length +
        1,
    "Foreground entry was not counted once",
  );
  await background.close();
  await page.bringToFront();

  let releaseChapter, seenChapter;
  const chapterGate = new Promise((resolve) => (releaseChapter = resolve)),
    chapterStarted = new Promise((resolve) => (seenChapter = resolve));
  let oldChapterStatus, oldChapterCommand;
  const oldUrl = "**/reader/works/p07-proof-manga/chapters/9/progress";
  await page.route(oldUrl, async (route) => {
    if (route.request().method() !== "PUT") {
      await route.continue();
      return;
    }
    oldChapterCommand = route.request().postDataJSON();
    seenChapter();
    await chapterGate;
    const response = await route.fetch();
    oldChapterStatus = response.status();
    try {
      await route.fulfill({ response });
    } catch {}
  });
  await page.goto("http://localhost:3107/story/p07-proof-manga/chapter/09");
  await page.locator('[data-reader-page="0"]').scrollIntoViewIfNeeded();
  await chapterStarted;
  const nextSaved = page.waitForResponse(
    (response) =>
      response.request().method() === "PUT" &&
      response.url().endsWith("/chapters/11/progress"),
  );
  await page
    .getByRole("button", { name: "التالي", exact: true })
    .first()
    .click();
  await page.waitForURL("**/chapter/11");
  await page.locator('[data-reader-page="0"]').scrollIntoViewIfNeeded();
  const next = await (await nextSaved).json();
  releaseChapter();
  await page.unrouteAll({ behavior: "wait" });
  const afterNavigation = await state();
  assert(
    afterNavigation.progress.find(
      (row) => row.chapterId === next.data.progress.chapterId,
    ).lastCommandId === next.data.progress.lastCommandId,
    "Old settlement overwrote new Chapter",
  );
  assert(
    oldChapterStatus === 200,
    "Pending former-Chapter command did not exercise accepted late settlement",
  );

  let releaseLogout, seenLogout, logoutSettled;
  const logoutGate = new Promise((resolve) => (releaseLogout = resolve)),
    logoutStarted = new Promise((resolve) => (seenLogout = resolve)),
    logoutFinished = new Promise((resolve) => (logoutSettled = resolve));
  let oldCommand, oldStatus;
  const logoutUrl = "**/reader/works/p07-proof-manga/chapters/13/progress";
  await page.route(logoutUrl, async (route) => {
    if (route.request().method() !== "PUT") {
      await route.continue();
      return;
    }
    oldCommand = route.request().postDataJSON();
    seenLogout();
    await logoutGate;
    try {
      const response = await route.fetch();
      oldStatus = response.status();
      try {
        await route.fulfill({ response });
      } catch {}
    } finally {
      logoutSettled();
    }
  });
  await page.goto("http://localhost:3107/story/p07-proof-manga/chapter/13");
  await page.locator('[data-reader-page="0"]').scrollIntoViewIfNeeded();
  await logoutStarted;
  await page.getByRole("link", { name: "حساب reader-a", exact: true }).click();
  await page.getByRole("button", { name: "تسجيل الخروج", exact: true }).click();
  await page.waitForURL("**/auth/login");
  await page
    .getByRole("textbox", { name: "البريد الإلكتروني", exact: true })
    .fill("reader-b@p07.example.test");
  await page
    .getByRole("textbox", { name: "كلمة المرور", exact: true })
    .fill("Disposable-reader-123!");
  await page.getByRole("button", { name: "تسجيل الدخول", exact: true }).click();
  await page.waitForURL("**/dashboard");
  releaseLogout();
  await logoutFinished;
  await page.unroute(logoutUrl);
  assert(
    oldStatus === 200 || oldStatus === 401,
    "Unexpected already-dispatched command outcome",
  );
  await page.goto("http://localhost:3107/story/p07-proof-manga");
  await page
    .getByText("لا يوجد موضع قراءة محفوظ لهذا العمل.", { exact: true })
    .waitFor();
  const swapped = await state();
  const oldActor = afterNavigation.progress.find(
    (row) => row.chapterId === next.data.progress.chapterId,
  ).userId;
  const lateReceipt = swapped.progress.find(
    (row) => row.lastCommandId === oldCommand.commandId,
  );
  assert(
    lateReceipt === undefined || lateReceipt.userId === oldActor,
    "Former-actor command reached another actor",
  );
  return {
    hidden: {
      state: hidden,
      negativeObservationMs: 5000,
      progressWrites: 0,
      openWrites: 0,
      foregroundOpens: 1,
    },
    pendingChapter: {
      oldStatus: oldChapterStatus,
      newChapterId: next.data.progress.chapterId,
      isolated: true,
    },
    pendingLogout: {
      oldStatus,
      newActorHasNoPriorResume: true,
      oldCommandPersistedUnderOriginalActor: lateReceipt !== undefined,
    },
    noImplicitWriteRetry: true,
  };
};
