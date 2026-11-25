async (page) => {
  await page.bringToFront();
  await page.unrouteAll({ behavior: "ignoreErrors" });
  const assert = (ok, message) => {
    if (!ok) throw new Error(message);
  };
  const state = async () =>
    (await page.request.get("http://127.0.0.1:4101/state")).json();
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
    conflict: {
      clientWrites,
      winnerVersion: winner.version,
      nextVersion: acknowledged.data.progress.version,
      viewportStable: true,
    },
  };
};
