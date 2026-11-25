async (page) => {
  const results = [];
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  for (const [constrained, reduced] of [
    [false, false],
    [true, false],
    [false, true],
    [true, true],
  ]) {
    await cdp.send("Network.emulateNetworkConditions", {
      offline: false,
      latency: 30,
      downloadThroughput: constrained ? 262144 : 4194304,
      uploadThroughput: 524288,
      connectionType: constrained ? "cellular2g" : "wifi",
    });
    await page.goto("http://localhost:3107/dashboard");
    await page.addInitScript((constrained) => {
      Object.defineProperty(navigator, "connection", {
        configurable: true,
        value: Object.assign(new EventTarget(), {
          effectiveType: constrained ? "2g" : "4g",
          saveData: constrained,
        }),
      });
    }, constrained);
    await page.emulateMedia({
      reducedMotion: reduced ? "reduce" : "no-preference",
    });
    const setup = await (
      await page.request.post("http://127.0.0.1:4102/duplicate-setup", {
        data: {},
      })
    ).json();
    let release, started;
    const gate = new Promise((resolve) => {
      release = resolve;
    });
    const pending = new Promise((resolve) => {
      started = resolve;
    });
    let selectedURL;
    await page.route(
      "**/reader/works/p07-proof-manga/chapters/9/pages/*/content*",
      async (route) => {
        selectedURL = route.request().url();
        started();
        await gate;
        const response = await route.fetch();
        if (response.status() !== 200)
          throw new Error("Surviving selected page did not return 200");
        await route.fulfill({ response });
      },
    );
    await page.goto("http://localhost:3107/story/p07-proof-manga/chapter/09");
    await pending;
    const observed = await page.evaluate(() => ({
      saveData: navigator.connection.saveData,
      reduced: matchMedia("(prefers-reduced-motion: reduce)").matches,
    }));
    if (observed.saveData !== constrained || observed.reduced !== reduced)
      throw new Error(
        "Browser did not enter the stated policy/motion conditions",
      );
    if (!selectedURL.includes(setup.selected.id))
      throw new Error(
        "Requested distant duplicate instead of useful selected page",
      );
    const edit = await page.request.post(
      "http://127.0.0.1:4102/duplicate-edit",
      { data: {} },
    );
    if (!edit.ok()) throw new Error("P04 duplicate edit failed");
    release();
    await page.waitForFunction(() => {
      const img = document.querySelector('[data-reader-page="0"] img');
      return img?.complete && img.naturalWidth > 0;
    });
    results.push({
      constrained,
      reduced,
      observed,
      selectedURL,
      selectedPage: setup.selected.id,
      distantPage: setup.duplicate.id,
      status: 200,
    });
    await page.unrouteAll({ behavior: "wait" });
  }
  await page.goto("http://localhost:3107/dashboard");
  await page.waitForFunction(() => window.__p07.ledger.size === 0);
  await cdp.detach();
  return {
    results,
    remainingURLs: await page.evaluate(() => window.__p07.ledger.size),
  };
};
