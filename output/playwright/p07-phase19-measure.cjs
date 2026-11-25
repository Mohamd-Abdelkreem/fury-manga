async (page) => {
  await page.addInitScript(() => {
    const ledger = new Map();
    const metrics = {
      created: 0,
      revoked: 0,
      active: 0,
      peakCount: 0,
      peakEncoded: 0,
      peakSourceEncoded: 0,
      peakPixels: 0,
      peakStill: 0,
      firstUseful: null,
      loads: [],
      shifts: [],
    };
    window.__p07 = { ledger, metrics };
    const sample = () => {
      let encoded = 0,
        sourceEncoded = 0,
        pixels = 0,
        still = 0;
      for (const record of ledger.values()) {
        encoded += record.bytes;
        if (!record.still) sourceEncoded += record.bytes;
        pixels += record.pixels ?? 0;
        if (record.still) still += record.bytes;
      }
      metrics.active = ledger.size;
      metrics.peakCount = Math.max(metrics.peakCount, ledger.size);
      metrics.peakEncoded = Math.max(metrics.peakEncoded, encoded);
      metrics.peakSourceEncoded = Math.max(
        metrics.peakSourceEncoded,
        sourceEncoded,
      );
      metrics.peakPixels = Math.max(metrics.peakPixels, pixels);
      metrics.peakStill = Math.max(metrics.peakStill, still);
    };
    const originalOpen = XMLHttpRequest.prototype.open,
      originalSend = XMLHttpRequest.prototype.send;
    const targets = new WeakMap();
    metrics.transfers = 0;
    metrics.peakTransfers = 0;
    metrics.transferEvents = [];
    XMLHttpRequest.prototype.open = function (method, url, ...rest) {
      targets.set(
        this,
        method === "GET" && /\/pages\/[^/]+\/content/.test(String(url)),
      );
      return originalOpen.call(this, method, url, ...rest);
    };
    XMLHttpRequest.prototype.send = function (body) {
      if (targets.get(this)) {
        metrics.transfers++;
        metrics.peakTransfers = Math.max(
          metrics.peakTransfers,
          metrics.transfers,
        );
        metrics.transferEvents.push({
          event: "start",
          time: performance.now(),
          active: metrics.transfers,
        });
        let done = false;
        const finish = () => {
          if (!done) {
            done = true;
            metrics.transfers--;
            metrics.transferEvents.push({
              event: "settled",
              time: performance.now(),
              active: metrics.transfers,
            });
          }
        };
        this.addEventListener("load", finish, { once: true });
        this.addEventListener("error", finish, { once: true });
        this.addEventListener("abort", finish, { once: true });
      }
      return originalSend.call(this, body);
    };
    const create = URL.createObjectURL.bind(URL),
      revoke = URL.revokeObjectURL.bind(URL);
    URL.createObjectURL = (blob) => {
      const url = create(blob);
      const record = {
        bytes: blob.size,
        pixels: 0,
        still: blob.type === "image/png",
      };
      ledger.set(url, record);
      metrics.created++;
      sample();
      void blob.arrayBuffer().then((buffer) => {
        const bytes = new Uint8Array(buffer),
          view = new DataView(buffer);
        if (blob.type === "image/png")
          record.pixels = view.getUint32(16) * view.getUint32(20);
        if (blob.type === "image/webp") {
          let width = 0,
            height = 0,
            frames = 0;
          for (let at = 12; at + 8 <= bytes.length;) {
            const tag = String.fromCharCode(...bytes.slice(at, at + 4)),
              length = view.getUint32(at + 4, true);
            if (tag === "VP8X") {
              width =
                1 +
                bytes[at + 12] +
                (bytes[at + 13] << 8) +
                (bytes[at + 14] << 16);
              height =
                1 +
                bytes[at + 15] +
                (bytes[at + 16] << 8) +
                (bytes[at + 17] << 16);
            }
            if (tag === "VP8 ") {
              width = view.getUint16(at + 14, true) & 16383;
              height = view.getUint16(at + 16, true) & 16383;
            }
            if (tag === "ANMF") frames++;
            at += 8 + length + (length % 2);
          }
          record.pixels =
            width *
            height *
            (matchMedia("(prefers-reduced-motion: reduce)").matches
              ? 1
              : Math.max(1, frames));
        }
        sample();
      });
      return url;
    };
    URL.revokeObjectURL = (url) => {
      if (ledger.delete(url)) metrics.revoked++;
      revoke(url);
      sample();
    };
    const useful = () => {
      const visible = [
        ...document.querySelectorAll("[data-reader-page] img"),
      ].some((img) => {
        const box = img.getBoundingClientRect();
        return (
          img.complete &&
          img.naturalWidth > 0 &&
          box.bottom > 0 &&
          box.top < innerHeight &&
          getComputedStyle(img).opacity === "1"
        );
      });
      if (visible && metrics.firstUseful === null)
        metrics.firstUseful = performance.now();
      if (metrics.firstUseful === null) requestAnimationFrame(useful);
    };
    requestAnimationFrame(useful);
    document.addEventListener(
      "load",
      (event) => {
        if (
          event.target instanceof HTMLImageElement &&
          event.target.closest("[data-reader-page]")
        ) {
          const index = event.target
            .closest("[data-reader-page]")
            .getAttribute("data-reader-page");
          metrics.loads.push({ index, time: performance.now() });
          if (metrics.firstUseful === null)
            metrics.firstUseful = performance.now();
        }
      },
      true,
    );
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries())
        if (!entry.hadRecentInput) metrics.shifts.push(entry.value);
    }).observe({ type: "layout-shift", buffered: true });
  });
  return {
    instrumentation:
      "URL lifetime, encoded bytes, canonical frame pixels, still costs, actual loads and layout shifts",
  };
};
