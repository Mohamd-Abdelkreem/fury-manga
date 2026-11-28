async (page) => {
  const fixture = "__FURY_BENCHMARK_INPUT__";
  const browser = page.context().browser();
  if (!browser) throw new Error("Benchmark requires a Chromium browser.");
  const context = await browser.newContext({
    viewport: fixture.viewport,
    deviceScaleFactor: fixture.dpr,
    serviceWorkers: "block",
  });
  try {
    const probe = await context.newPage();
    const cdp = await context.newCDPSession(probe);
    await cdp.send("Network.enable");
    await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
    await probe.goto(fixture.origin + "/api/v1/openapi.json");
    return await probe.evaluate(
      async ({ entries, bearer, frameBox, commentBox }) => {
        const measure = async (key) => {
          document.body.replaceChildren();
          const started = performance.now();
          const fetchImage = async (entry) => {
            const reply = await fetch(entry[key], {
              headers: { Authorization: "Bearer " + bearer },
              cache: "no-store",
            });
            if (!reply.ok)
              throw new Error("Benchmark image rejected " + reply.status);
            const blob = await reply.blob();
            const image = await createImageBitmap(blob);
            try {
              const canvas = document.createElement("canvas");
              const width =
                entry.kind === "avatar_frame" ? frameBox : commentBox;
              canvas.width = Math.ceil(width * devicePixelRatio);
              if (key === "rendition" && image.width < canvas.width)
                throw new Error(
                  "Rendition is undersized for its CSS box and DPR.",
                );
              canvas.height = Math.ceil(
                (canvas.width * image.height) / image.width,
              );
              canvas.style.width = width + "px";
              canvas
                .getContext("2d")
                .drawImage(image, 0, 0, canvas.width, canvas.height);
              document.body.append(canvas);
              return {
                bytes: blob.size,
                decodedMs: performance.now() - started,
              };
            } finally {
              image.close();
            }
          };
          const results = [];
          for (let index = 0; index < entries.length; index += 2) {
            results.push(
              ...(await Promise.all(
                entries.slice(index, index + 2).map(fetchImage),
              )),
            );
          }
          return {
            bytes: results.reduce((sum, response) => sum + response.bytes, 0),
            firstDecodeMs: Math.min(
              ...results.map((response) => response.decodedMs),
            ),
            allDecodeMs: performance.now() - started,
          };
        };
        return {
          master: await measure("master"),
          cold: await measure("rendition"),
          warm: await measure("rendition"),
        };
      },
      fixture,
    );
  } finally {
    await context.close();
  }
};
