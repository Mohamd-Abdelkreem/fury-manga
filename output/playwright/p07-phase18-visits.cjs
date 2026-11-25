async (page) => {
  const actor = "0abf1649-a960-4cdb-808f-ff6d92a8a5bf",
    chapter = "b81f0fd1-b68b-4a46-85a6-67bb18907df4";
  const state = async () =>
    (await page.request.get("http://127.0.0.1:4001/state")).json();
  const count = async () =>
    (await state()).opens.filter(
      (row) => row.userId === actor && row.chapterId === chapter,
    ).length;
  const assert = (ok, message) => {
    if (!ok) throw new Error(message);
  };
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await page.bringToFront();
  const before = await count();
  const first = page.waitForResponse(
    (r) =>
      r.request().method() === "POST" &&
      r.url().endsWith("/chapters/3/opens") &&
      r.status() === 201,
  );
  const saved = page.waitForResponse(
    (r) =>
      r.request().method() === "PUT" &&
      r.url().endsWith("/chapters/3/progress") &&
      r.status() === 200,
  );
  await page.goto("http://localhost:3107/story/p07-proof-manga/chapter/3");
  await first;
  await saved;
  assert(
    (await count()) === before + 1,
    "Initial intentional entry was duplicated",
  );
  const old = await page
    .locator('[data-reader-page="0"] img')
    .getAttribute("src");
  const changed = await page.request.post(
    "http://127.0.0.1:4002/replace-page",
    { data: {} },
  );
  assert(changed.ok(), "Canonical page replacement failed");
  const refreshed = page.waitForResponse(
    (r) =>
      r.request().method() === "GET" &&
      r.url().endsWith("/reader/works/p07-proof-manga/chapters/3") &&
      r.status() === 200,
  );
  const blank = await page.context().newPage();
  await blank.bringToFront();
  await page.waitForFunction(
    () => document.visibilityState === "hidden",
    null,
    { polling: 100 },
  );
  await page.bringToFront();
  await blank.close();
  await refreshed;
  await page.waitForFunction((old) => {
    const i = document.querySelector('[data-reader-page="0"] img');
    return i?.complete && i.naturalWidth > 0 && i.getAttribute("src") !== old;
  }, old);
  let duplicate = false;
  await page
    .waitForResponse(
      (r) =>
        r.request().method() === "POST" &&
        r.url().endsWith("/chapters/3/opens"),
      { timeout: 5000 },
    )
    .then(
      () => {
        duplicate = true;
      },
      (error) => {
        if (error.name !== "TimeoutError") throw error;
      },
    );
  assert(
    !duplicate && (await count()) === before + 1,
    "Content remount created another visit",
  );
  await page
    .getByRole("link", { name: "تفاصيل العمل", exact: true })
    .first()
    .click();
  await page.waitForURL("**/story/p07-proof-manga");
  const next = page.waitForResponse(
    (r) =>
      r.request().method() === "POST" &&
      r.url().endsWith("/chapters/3/opens") &&
      r.status() === 201,
  );
  await page.locator('a[href="/story/p07-proof-manga/chapter/03"]').click();
  await next;
  assert(
    (await count()) === before + 2,
    "Intentional return did not create a distinct visit",
  );
  const urls = await page.evaluate(() => [...window.__p07.ledger.keys()]);
  await page
    .getByRole("link", { name: "تفاصيل العمل", exact: true })
    .first()
    .click();
  await page.waitForFunction(
    (urls) =>
      urls.every((url) => !window.__p07.ledger.has(url)) &&
      window.__p07.metrics.transfers === 0,
    urls,
  );
  return {
    initialUnpaddedEntry: 1,
    contentReplacementRemountAdditionalVisits: 0,
    intentionalPaddedReturnAdditionalVisits: 1,
    negativeObservationMs: 5000,
    remainingReaderUrls: 0,
  };
};
