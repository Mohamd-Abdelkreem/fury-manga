async (page) => {
  await page.unrouteAll({ behavior: "ignoreErrors" });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 20,
    downloadThroughput: 10485760,
    uploadThroughput: 1048576,
    connectionType: "wifi",
  });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const description = page.waitForResponse(
    (r) =>
      r.url().endsWith("/reader/works/p07-proof-manga/chapters/1") &&
      r.status() === 200,
  );
  await page.goto("http://localhost:3107/story/p07-proof-manga/chapter/01");
  const descriptor = (await (await description).json()).data;
  const target = descriptor.content.pages[23];
  const saved = page.waitForResponse(
    async (r) =>
      r.request().method() === "PUT" &&
      r.url().endsWith("/chapters/1/progress") &&
      r.status() === 200 &&
      (await r.json()).data.progress.locator.pageId === target.pageId,
  );
  await page.locator('[data-reader-page="23"]').scrollIntoViewIfNeeded();
  await page.waitForFunction(() => {
    const img = document.querySelector('[data-reader-page="23"] img');
    return img?.complete && img.naturalWidth > 0;
  });
  const progress = (await (await saved).json()).data.progress;
  await page
    .getByRole("link", { name: "تفاصيل العمل", exact: true })
    .first()
    .click();
  await page
    .getByRole("link", { name: "متابعة القراءة — الفصل 1", exact: true })
    .waitFor();
  await cdp.detach();
  return { establishedLatestMeaningfulChapter: 1, pageIndex: 23, progress };
};
