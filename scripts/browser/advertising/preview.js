// Playwright CLI run-code callback. Use a disposable session with every format enabled.
async (page) => {
  const origin = "http://localhost:31822";
  const browser = page.context().browser();
  const evidence = [];
  for (const width of [1440, 390]) {
    const context = await browser.newContext({
      viewport: { width, height: 900 },
    });
    try {
      const tab = await context.newPage();
      const external = new Set();
      context.on("request", (request) => {
        const url = new URL(request.url());
        if (
          /^https?:$/.test(url.protocol) &&
          !["localhost", "127.0.0.1"].includes(url.hostname)
        )
          external.add(url.hostname);
      });
      const check = async (path, banners) => {
        await tab.goto(origin + path);
        await tab
          .locator("[data-ad-placement]")
          .first()
          .waitFor({ state: banners ? "visible" : "detached" });
        if ((await tab.locator("[data-ad-placement]").count()) !== banners)
          throw new Error("Unexpected banner count on " + path);
      };
      await check("/discover", 1);
      const dialog = tab.locator("dialog[data-ad-demo]");
      await dialog.waitFor();
      await tab.keyboard.press("Escape");
      await dialog.waitFor({ state: "detached" });
      await check("/stories", 1);
      const popup = tab.getByText("اختبار Popunder");
      await popup.click();
      await tab.getByText(/المعاينة غير متاحة/).waitFor();
      await tab.clock.setFixedTime(new Date(Date.now() + 301000));
      const opened = tab.waitForEvent("popup");
      await popup.click();
      const demo = await opened;
      await demo.locator("main[data-ad-demo]").waitFor();
      if (demo.url() !== "about:blank")
        throw new Error("Unexpected Popunder navigation");
      await demo.close();
      await check("/", 1);
      await check("/auth/login", 0);
      if (await tab.locator("[data-ad-demo]").count())
        throw new Error("Unexpected login preview");
      evidence.push({ width, external: [...external] });
    } finally {
      await context.close();
    }
  }
  return evidence;
};
