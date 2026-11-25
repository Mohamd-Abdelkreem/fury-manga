async (page) => {
  const assert = (condition, message) => {
    if (!condition) throw new Error(message);
  };
  const publicWork = await (
    await page.request.get(
      "http://localhost:4000/api/v1/content/catalog/works/p07-proof-manga",
    )
  ).json();
  const cover = await (
    await page.request.get(
      "http://localhost:4000" + publicWork.data.work.coverPath,
    )
  ).body();
  const image = cover;
  await page.unrouteAll({ behavior: "ignoreErrors" });
  page.once("dialog", async (dialog) => {
    if (dialog.type() === "beforeunload") await dialog.accept();
    else await dialog.dismiss();
  });
  await page.goto("http://localhost:3107/dashboard");
  await page.getByRole("button", { name: "تسجيل الخروج", exact: true }).click();
  await page.waitForURL("**/auth/login");
  await page
    .getByRole("textbox", { name: "البريد الإلكتروني", exact: true })
    .fill("admin@p07.example.test");
  await page
    .getByRole("textbox", { name: "كلمة المرور", exact: true })
    .fill("Disposable-reader-123!");
  await page.getByRole("button", { name: "تسجيل الدخول", exact: true }).click();
  await page.waitForURL((url) => !url.pathname.includes("/auth/login"));
  const created = [];
  for (const type of ["manga", "novel"]) {
    const slug = `p07-ui-${type}-${crypto.randomUUID().slice(0, 8)}`;
    await page.goto("http://localhost:3107/admin/works/new");
    await page.locator("#work-title").fill(slug);
    await page.locator("#work-slug").fill(slug);
    await page.locator("#work-type").selectOption(type);
    await page.locator("#work-author").fill("P07 browser author");
    await page
      .locator("#work-synopsis")
      .fill("Persisted browser-created acceptance work.");
    await page
      .getByRole("checkbox", { name: "P07 Proof", exact: true })
      .check();
    await page.getByLabel("رفع غلاف جديد", { exact: true }).setInputFiles({
      name: "cover.webp",
      mimeType: "image/webp",
      buffer: cover,
    });
    await page
      .getByText("سيُربط الوسيط المختار بالمسودة عند الحفظ.", { exact: true })
      .waitFor();
    const saved = page.waitForResponse(
      (response) =>
        response.request().method() === "POST" &&
        response.url().endsWith("/content/admin/works"),
    );
    await page.getByRole("button", { name: "حفظ ونشر", exact: true }).click();
    const response = await saved;
    assert(response.status() === 201, "UI Work creation failed");
    const work = (await response.json()).data.work;
    await page.waitForURL(`**/admin/works/${work.id}/edit`);
    assert(work.publicationStatus === "published", "UI Work was not published");
    await page.goto(
      `http://localhost:3107/admin/works/${work.id}/chapters/new`,
    );
    await page.locator("#chapter-number").fill("1");
    await page.locator("#chapter-title").fill("Browser-created chapter");
    if (type === "novel") {
      await page.getByRole("button", { name: "فقرة", exact: true }).click();
      await page
        .locator("#text-inline-0-0")
        .fill(
          "هذا فصل نصي أُنشئ ونُشر من واجهة الإدارة للتحقق من القراءة المحفوظة.",
        );
    } else
      await page
        .getByLabel("ارفع صورة صفحة أو اختر صورة مقبولة", { exact: true })
        .setInputFiles({
          name: "page.webp",
          mimeType: "image/webp",
          buffer: image,
        });
    const chapterSaved = page.waitForResponse(
      (response) =>
        response.request().method() === "POST" &&
        response.url().endsWith(`/content/admin/works/${work.id}/chapters`),
    );
    if (type === "manga")
      await page
        .getByRole("button", { name: "إزالة الصفحة 1", exact: true })
        .waitFor();
    await page
      .getByRole("button", { name: "حفظ المسودة", exact: true })
      .click();
    const chapterResponse = await chapterSaved;
    assert(chapterResponse.status() === 201, "UI Chapter creation failed");
    const chapter = (await chapterResponse.json()).data.chapter;
    await page.waitForURL(`**/chapters/${chapter.id}/edit`);
    await page.getByRole("button", { name: "نشر الفصل", exact: true }).click();
    const published = page.waitForResponse(
      (response) =>
        response.request().method() === "PUT" &&
        response.url().includes(`/chapters/${chapter.id}/publication`),
    );
    await page.getByRole("button", { name: "تأكيد", exact: true }).click();
    const publication = await published;
    assert(publication.status() === 200, "UI Chapter publication failed");
    created.push({
      type,
      slug,
      workId: work.id,
      chapterId: chapter.id,
      workStatus: work.publicationStatus,
      chapterPublished: true,
    });
  }
  return { adminBrowserCreatedAndPublished: created };
};
