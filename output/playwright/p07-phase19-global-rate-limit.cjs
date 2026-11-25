async (page) => {
  await page.bringToFront();
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await page.goto("http://localhost:3107/story/p07-proof-manga/chapter/01");
  const image = page.getByAltText("صفحة 1", { exact: true });
  await image.waitFor();
  await page.waitForFunction(() => {
    const image = document.querySelector('[data-reader-page="0"] img');
    return image?.complete && image.naturalWidth > 0;
  });
  const original = await image.getAttribute("src");
  const before = await (
    await page.request.get("http://127.0.0.1:4101/state")
  ).json();
  let limited,
    attempts = 0;
  while (attempts++ < 101) {
    const response = await page.request.get(
      "http://127.0.0.1:4000/api/v1/reader/works/p07-proof-manga/chapters/1/progress",
    );
    if (response.status() === 429) {
      limited = {
        status: 429,
        retryAfter: response.headers()["retry-after"],
        cacheControl: response.headers()["cache-control"],
        code: (await response.json()).code,
      };
      break;
    }
    if (response.status() !== 401)
      throw new Error(`Unexpected unauthenticated read ${response.status()}`);
  }
  if (
    !limited ||
    limited.code !== "RATE_LIMIT_EXCEEDED" ||
    Number(limited.retryAfter) <= 0 ||
    limited.cacheControl !== "private, no-store"
  )
    throw new Error(JSON.stringify(limited));
  const refetched = page.waitForResponse(
    (r) =>
      r.status() === 429 &&
      r.request().method() === "GET" &&
      r.url().endsWith("/reader/works/p07-proof-manga/chapters/1"),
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
  await refetched;
  if ((await image.getAttribute("src")) !== original)
    throw new Error("Global 429 removed authorized image");
  const after = await (
    await page.request.get("http://127.0.0.1:4101/state")
  ).json();
  if (JSON.stringify(before.progress) !== JSON.stringify(after.progress))
    throw new Error("Rejected reads changed progress");
  return {
    globalLimitUnchanged: true,
    attempts,
    limited,
    knownImageRetained: true,
    progressUnchanged: true,
  };
};
