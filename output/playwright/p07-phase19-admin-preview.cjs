async (page) => {
  const workId = "c616ff1f-f1c8-42b7-aca0-e8331454266d",
    chapterId = "25c73fac-726c-4616-95ed-b52f4b201f69";
  const assert = (ok, message) => {
    if (!ok) throw new Error(message);
  };
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(
    `http://localhost:3107/admin/works/${workId}/chapters/${chapterId}/edit`,
  );
  await page.getByRole("button", { name: "معاينة خاصة", exact: true }).click();
  const dialog = page.getByRole("dialog");
  const useful = async () =>
    page.waitForFunction(() => {
      const img = document.querySelector('[role="dialog"] img');
      return img?.complete && img.naturalWidth > 0;
    });
  await useful();
  const initial = await dialog
    .getByRole("img", { name: "صفحة 1", exact: true })
    .getAttribute("src");
  await dialog
    .getByRole("button", { name: "النسخة المحفوظة", exact: true })
    .click();
  await useful();
  await page.waitForFunction((url) => !window.__p07.ledger.has(url), initial);
  const saved = await dialog
    .getByRole("img", { name: "صفحة 1", exact: true })
    .getAttribute("src");
  assert(saved !== initial, "Saved preview did not replace the generation");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await useful();
  await page.waitForFunction((url) => !window.__p07.ledger.has(url), saved);
  await dialog
    .getByRole("button", { name: "إغلاق المعاينة", exact: true })
    .click();
  await page.waitForFunction(() => window.__p07.ledger.size === 0);
  const imageTeardown = await page.evaluate(() => ({
    created: window.__p07.metrics.created,
    revoked: window.__p07.metrics.revoked,
    active: window.__p07.ledger.size,
  }));
  assert(imageTeardown.created === imageTeardown.revoked, "Preview URL leak");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  return {
    draftAndSavedActualMedia: true,
    reducedMotionReplacement: true,
    imageTeardown,
  };
};
