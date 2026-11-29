import { readFile } from "node:fs/promises";

import sharp from "sharp";
import { expect, it } from "vitest";

import { starterArtwork } from "../../modules/gifts/starter-artwork.js";
import { ImageProcessor } from "./image-processor.js";
import { adminRenditionWidth, selectRenditionWidth } from "./rendition-size.js";

const processor = new ImageProcessor();
const artworkRoot = new URL(
  "../../../../../docs/design/appearance-assets/",
  import.meta.url,
);

it("prepares an ordinary batch of cold starter thumbnails in the shared native lanes", async () => {
  const imageProcessor = new ImageProcessor();
  const sources = await Promise.all(
    starterArtwork.map(({ filename }) =>
      readFile(new URL(filename, artworkRoot)),
    ),
  );
  const thumbnails = await Promise.all(
    sources.map((source) => imageProcessor.resizeAppearance(source, 96)),
  );
  for (const thumbnail of thumbnails) {
    expect((await sharp(thumbnail).metadata()).width).toBe(96);
  }
});

it.each(starterArtwork)(
  "preserves the center, artwork edges and aspect of $filename",
  async ({ filename, type }) => {
    const source = await readFile(new URL(filename, artworkRoot));
    const master = await processor.process(source, type, "image/png", filename);
    for (const [purpose, requested] of [
      ["thumbnail", adminRenditionWidth(type, "thumbnail", 1)],
      ["thumbnail", adminRenditionWidth(type, "thumbnail", 2)],
      ["display", adminRenditionWidth(type, "display", 1)],
      ["display", adminRenditionWidth(type, "display", 2)],
    ] as const) {
      const expectedWidth = selectRenditionWidth(
        type,
        purpose,
        requested,
        master.width,
      );
      const rendition = await processor.resizeAppearance(
        master.bytes,
        expectedWidth,
      );
      const { data: pixels, info } = await sharp(rendition)
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });
      expect(info.width).toBe(expectedWidth);
      expect(info.height).toBe(
        Math.round((master.height * info.width) / master.width),
      );
      const alphaAt = (x: number, y: number) =>
        pixels[(y * info.width + x) * 4 + 3];
      expect(
        alphaAt(Math.floor(info.width / 2), Math.floor(info.height / 2)),
      ).toBe(0);
      const hasVisibleEdge = (start: number, end: number) => {
        for (
          let y = Math.floor(info.height * 0.3);
          y < info.height * 0.7;
          y++
        ) {
          for (let x = start; x < end; x++)
            if ((alphaAt(x, y) ?? 0) > 128) return true;
        }
        return false;
      };
      expect(hasVisibleEdge(0, Math.floor(info.width * 0.3))).toBe(true);
      expect(hasVisibleEdge(Math.ceil(info.width * 0.7), info.width)).toBe(
        true,
      );
      if (purpose === "thumbnail")
        expect(rendition.length).toBeLessThan(source.length);
    }
  },
);

it("resizes accepted user avatars and avoids enlarging small sources", async () => {
  const image = await sharp({
    create: { width: 160, height: 128, channels: 4, background: "#342dcc99" },
  })
    .png()
    .toBuffer();
  const master = await processor.process(
    image,
    "user_avatar",
    "image/png",
    "avatar.png",
  );
  const width = selectRenditionWidth(
    "user_avatar",
    "display",
    208,
    master.width,
  );
  const bytes = await processor.resizeAppearance(master.bytes, width);
  expect(await sharp(bytes).metadata()).toMatchObject({
    width: 160,
    height: 128,
    hasAlpha: true,
  });
});
