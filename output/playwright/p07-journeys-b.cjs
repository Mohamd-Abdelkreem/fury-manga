async (page) => {
  const assert = (condition, message) => {
    if (!condition) throw new Error(message);
  };
  const state = async () =>
    (await page.request.get("http://127.0.0.1:4001/state")).json();
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await page.request.post("http://127.0.0.1:4001/progress-clear", { data: {} });
  await page.setViewportSize({ width: 1366, height: 900 });
  const savedText = page.waitForResponse(
    (response) =>
      response.request().method() === "PUT" &&
      response.url().endsWith("/chapters/2/progress"),
  );
  await page.goto("http://localhost:3107/story/p07-proof-novel/chapter/02");
  await savedText;
  const completedText = page.waitForResponse(
    (response) =>
      response.request().method() === "PUT" &&
      response.url().endsWith("/chapters/2/progress"),
  );
  await page.locator("article > p").last().scrollIntoViewIfNeeded();
  const completed = await (await completedText).json();
  assert(
    completed.data.progress.completedAt !== null,
    "Text completion missing",
  );
  const backwards = page.waitForResponse(
    (response) =>
      response.request().method() === "PUT" &&
      response.url().endsWith("/chapters/2/progress"),
  );
  await page.locator("article > p").nth(20).scrollIntoViewIfNeeded();
  const previous = await (await backwards).json();
  assert(
    previous.data.progress.completedAt !== null,
    "Completion was erased by backward movement",
  );
  const oldVersion = previous.data.progress.version,
    chapterId = previous.data.progress.chapterId;
  await page.request.post("http://127.0.0.1:4001/edit-text", { data: {} });
  await page.goto("http://localhost:3107/story/p07-proof-novel");
  await page
    .getByText("تغيّر محتوى الفصل؛ ستبدأ القراءة من بدايته.", { exact: true })
    .waitFor();
  let releaseFallback;
  const fallbackGate = new Promise((resolve) => (releaseFallback = resolve));
  let fallbackSeen;
  const fallbackStarted = new Promise((resolve) => (fallbackSeen = resolve));
  const progressUrl = "**/reader/works/p07-proof-novel/chapters/2/progress";
  await page.route(progressUrl, async (route) => {
    if (route.request().method() !== "PUT") {
      await route.continue();
      return;
    }
    fallbackSeen(route.request().postDataJSON());
    await fallbackGate;
    const response = await route.fetch();
    await route.fulfill({ response });
  });
  await page
    .getByRole("link", { name: "متابعة القراءة — الفصل 2", exact: true })
    .click();
  const fallbackCommand = await fallbackStarted;
  await page.getByRole("status", { name: "تغيّر موضع القراءة" }).waitFor();
  assert(
    (
      await page.getByRole("status", { name: "تغيّر موضع القراءة" }).innerText()
    ).includes("لا يعني ذلك قراءة المحتوى الجديد"),
    "Changed completion is misleading",
  );
  const beforeAck = (await state()).progress.find(
    (row) => row.chapterId === chapterId,
  );
  assert(
    beforeAck.version === oldVersion,
    "Fallback positioning overwrote prior history",
  );
  assert(
    fallbackCommand.expectedVersion === oldVersion,
    "Fallback did not retain the accepted base",
  );
  const fallbackSaved = page.waitForResponse(
    (response) =>
      response.request().method() === "PUT" &&
      response.url().endsWith("/chapters/2/progress"),
  );
  releaseFallback();
  await fallbackSaved;
  await page.unroute(progressUrl);
  await page.waitForFunction(() =>
    document
      .querySelector('[aria-label="حالة حفظ موضع القراءة"]')
      ?.textContent.includes("اكتمل الفصل"),
  );
  const afterAck = (await state()).progress.find(
    (row) => row.chapterId === chapterId,
  );
  assert(
    afterAck.version === oldVersion + 1 && afterAck.percentage === 100,
    "First useful fallback display was not saved once",
  );

  let uncertainBody,
    uncertainRequests = 0;
  const uncertainUrl = "**/reader/works/p07-proof-manga/chapters/5/progress";
  await page.route(uncertainUrl, async (route) => {
    if (route.request().method() !== "PUT") {
      await route.continue();
      return;
    }
    uncertainRequests++;
    uncertainBody = route.request().postDataJSON();
    const committed = await route.fetch();
    assert(committed.status() === 200, "Lost-ack command did not commit");
    await route.abort("failed");
  });
  await page.goto("http://localhost:3107/story/p07-proof-manga/chapter/05");
  await page.locator('[data-reader-page="0"]').scrollIntoViewIfNeeded();
  await page
    .getByRole("button", { name: "التحقق من الموضع المحفوظ", exact: true })
    .waitFor();
  assert(
    (await page
      .getByRole("button", { name: "إعادة محاولة الحفظ", exact: true })
      .count()) === 0,
    "Uncertain retry preceded checking",
  );
  await page
    .getByRole("button", { name: "التحقق من الموضع المحفوظ", exact: true })
    .click();
  await page
    .getByRole("status", { name: "حالة حفظ موضع القراءة" })
    .filter({ hasText: "حُفظ موضع القراءة" })
    .waitFor();
  assert(uncertainRequests === 1, "Readback submitted another write");
  await page.unroute(uncertainUrl);
  const storedUncertain = (await state()).progress.find(
    (row) => row.lastCommandId === uncertainBody.commandId,
  );
  assert(storedUncertain?.version === 1, "Uncertain receipt mismatch");

  let releaseConflict, startedConflict;
  const conflictGate = new Promise((resolve) => (releaseConflict = resolve)),
    conflictStarted = new Promise((resolve) => (startedConflict = resolve));
  let winner,
    loserCommand,
    clientWrites = 0;
  const conflictUrl = "**/reader/works/p07-proof-manga/chapters/1/progress";
  await page.goto("http://localhost:3107/story/p07-proof-manga/chapter/01");
  await page.locator('[data-reader-page="0"]').waitFor();
  await page.route(conflictUrl, async (route) => {
    if (route.request().method() !== "PUT") {
      await route.continue();
      return;
    }
    clientWrites++;
    if (clientWrites > 1) {
      await route.continue();
      return;
    }
    loserCommand = route.request().postDataJSON();
    const won = await route.fetch({
      postData: { ...loserCommand, commandId: crypto.randomUUID() },
    });
    winner = (await won.json()).data.progress;
    startedConflict();
    await conflictGate;
    const lost = await route.fetch();
    assert(lost.status() === 409, "Expected exact real CAS conflict");
    await route.fulfill({ response: lost });
  });
  await page.locator('[data-reader-page="9"]').scrollIntoViewIfNeeded();
  await conflictStarted;
  await page.locator('[data-reader-page="14"]').scrollIntoViewIfNeeded();
  await page.waitForFunction(() => {
    const img = document.querySelector('[data-reader-page="14"] img');
    return img?.complete && img.naturalWidth > 0;
  });
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      ),
  );
  const viewportBefore = await page
    .locator('[data-reader-page="14"]')
    .boundingBox();
  releaseConflict();
  await page
    .getByRole("status", { name: "حالة حفظ موضع القراءة" })
    .filter({ hasText: "تغيّر موضع القراءة المحفوظ" })
    .waitFor();
  const reconciled = await state();
  assert(
    reconciled.progress.find((row) => row.chapterId === winner.chapterId)
      .lastCommandId === winner.lastCommandId,
    "Queued losing movement overwrote winner",
  );
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      ),
  );
  const viewportAfter = await page
    .locator('[data-reader-page="14"]')
    .boundingBox();
  assert(
    Math.abs(viewportBefore.y - viewportAfter.y) < 2,
    `Conflict reconciliation moved the useful page: ${JSON.stringify({ before: viewportBefore, after: viewportAfter, phase: await page.getByRole("status", { name: "حالة حفظ موضع القراءة" }).innerText() })}`,
  );
  const newSave = page.waitForResponse(
    (response) =>
      response.request().method() === "PUT" &&
      response.url().endsWith("/chapters/1/progress"),
  );
  await page.locator('[data-reader-page="15"]').scrollIntoViewIfNeeded();
  const acknowledged = await (await newSave).json();
  assert(
    acknowledged.data.progress.version === winner.version + 1,
    "Fresh movement used the losing base",
  );
  assert(clientWrites === 2, "Conflict automatically replayed queued movement");
  await page.unroute(conflictUrl);
  return {
    fallback: {
      oldVersion,
      beforeAckVersion: beforeAck.version,
      afterAckVersion: afterAck.version,
      percentage: afterAck.percentage,
      retainedCompletion: afterAck.completedAt === beforeAck.completedAt,
    },
    lostAcknowledgement: {
      requests: uncertainRequests,
      readbackResolved: true,
      version: storedUncertain.version,
    },
    conflict: {
      clientWrites,
      winnerVersion: winner.version,
      nextVersion: acknowledged.data.progress.version,
      viewportStable: true,
    },
  };
};
