async (page) => {
  await page.waitForURL((url) => !url.pathname.includes("/auth/login"));
  for (const [name, width, height] of [
    ["wide", 1366, 900],
    ["narrow", 390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    await page.goto("http://localhost:3107/story/p07-proof-manga");
    await page
      .getByRole("heading", { name: "p07-proof-manga", exact: true })
      .waitFor();
    await page.screenshot({
      path: `output/playwright/p07-before-detail-${name}.png`,
    });
    await page.goto("http://localhost:3107/story/p07-proof-manga/chapter/01");
    await page.getByAltText("صفحة 1", { exact: true }).waitFor();
    await page.locator('[data-reader-page="0"]').scrollIntoViewIfNeeded();
    await page.waitForFunction(() => {
      const img = document.querySelector('[data-reader-page="0"] img');
      return img?.complete && img.naturalWidth > 0;
    });
    await page.screenshot({
      path: `output/playwright/p07-before-reader-${name}.png`,
    });
  }
  console.log("Captured before screenshots at both viewports");
};
