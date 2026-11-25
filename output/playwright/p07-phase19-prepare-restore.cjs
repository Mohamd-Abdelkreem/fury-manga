async (page) => {
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 0,
    downloadThroughput: -1,
    uploadThroughput: -1,
    connectionType: "wifi",
  });
  await page.goto("http://localhost:3107/story/p07-proof-manga/chapter/01");
  await page.locator('[data-reader-page="25"] img').waitFor();
  const saved = page.waitForResponse(
    (response) =>
      response.request().method() === "PUT" &&
      response.url().endsWith("/chapters/1/progress") &&
      response.status() === 200,
  );
  await page.locator('[data-reader-page="23"]').scrollIntoViewIfNeeded();
  const progress = (await (await saved).json()).data.progress;
  await page
    .getByRole("link", { name: "تفاصيل العمل", exact: true })
    .first()
    .click();
  await page
    .getByRole("link", { name: "متابعة القراءة — الفصل 1", exact: true })
    .waitFor();
  await cdp.detach();
  return {
    establishedLatestMeaningfulChapter: 1,
    chapterId: progress.chapterId,
    version: progress.version,
    locator: progress.locator,
  };
};
