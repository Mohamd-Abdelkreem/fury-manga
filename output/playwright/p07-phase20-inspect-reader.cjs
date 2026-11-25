async (page) =>
  page.evaluate(() => ({
    url: location.href,
    scrollY,
    viewport: innerHeight,
    images: [...document.querySelectorAll("[data-reader-page] img")].map(
      (img) => ({
        alt: img.alt,
        src: img.getAttribute("src"),
        width: img.naturalWidth,
        complete: img.complete,
        opacity: getComputedStyle(img).opacity,
        display: getComputedStyle(img).display,
        visibility: getComputedStyle(img).visibility,
        box: img.getBoundingClientRect().toJSON(),
      }),
    ),
    metrics: window.__p07?.metrics,
  }));
