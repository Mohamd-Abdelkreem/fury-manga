import type { MediaClass } from "@fury/contracts";
import sharp from "sharp";

import { resizeAppearance } from "./appearance-rendition.js";
import { ANIMATED_IMAGE_LIMITS } from "./image-container.js";
import { mediaSha256 } from "./media-digest.js";
import { MediaImageProcessingBusyException } from "./media.errors.js";
import { validateImage, type ValidatedImage } from "./image-validation.js";

const maxWaitingRenditions = 16;
const maxCatalogEntries = 64;
const maxCatalogBytes = 8 * 1024 * 1024;

/** Uploads fail fast. Display encodes share the native slots and a bounded queue. */
export class ImageProcessor {
  private active = 0;
  private readonly waiting: (() => void)[] = [];
  private readonly catalog = new Map<string, Buffer | null>();
  private readonly preparingCatalog = new Map<string, Promise<Buffer | null>>();
  private catalogBytes = 0;

  async process(
    source: Buffer,
    mediaClass: MediaClass,
    declaredType: string,
    sourceName: string,
  ): Promise<ValidatedImage> {
    return this.withCapacity(() =>
      validateImage(source, mediaClass, declaredType, sourceName),
    );
  }

  async resizeAppearance(source: Buffer, width: number): Promise<Buffer> {
    return this.withCapacity(() => resizeAppearance(source, width), true);
  }

  async resizeCatalogCover(
    source: Buffer,
    digest = mediaSha256(source),
  ): Promise<Buffer | null> {
    const cached = this.catalog.get(digest);
    if (cached !== undefined) {
      this.catalog.delete(digest);
      this.catalog.set(digest, cached);
      return cached;
    }
    const preparing = this.preparingCatalog.get(digest);
    if (preparing !== undefined) return preparing;

    const rendition = this.withCapacity(
      () => this.encodeCatalogCover(source),
      true,
    );
    this.preparingCatalog.set(digest, rendition);
    try {
      const bytes = await rendition;
      this.cacheCatalogCover(digest, bytes);
      return bytes;
    } finally {
      this.preparingCatalog.delete(digest);
    }
  }

  private async encodeCatalogCover(source: Buffer): Promise<Buffer | null> {
    const width = 640;
    const cover = sharp(source, { failOn: "error" });
    const metadata = await cover.metadata();
    if ((metadata.pages ?? 1) > 1 || metadata.width <= width) return null;
    const rendition = await cover
      .rotate()
      .resize({ width, withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();
    return rendition.length < source.length ? rendition : null;
  }

  private cacheCatalogCover(digest: string, bytes: Buffer | null): void {
    const size = bytes?.length ?? 0;
    if (size > maxCatalogBytes) return;
    for (const [key, cached] of this.catalog) {
      if (
        this.catalog.size < maxCatalogEntries &&
        this.catalogBytes + size <= maxCatalogBytes
      )
        break;
      this.catalog.delete(key);
      this.catalogBytes -= cached?.length ?? 0;
    }
    this.catalog.set(digest, bytes);
    this.catalogBytes += size;
  }

  private async withCapacity<T>(
    process: () => Promise<T>,
    allowWait = false,
  ): Promise<T> {
    if (this.active < ANIMATED_IMAGE_LIMITS.concurrent) {
      this.active++;
    } else {
      if (!allowWait || this.waiting.length >= maxWaitingRenditions)
        throw new MediaImageProcessingBusyException();
      await new Promise<void>((resolve) => {
        this.waiting.push(resolve);
      });
    }
    try {
      const processed = await process();
      return processed;
    } finally {
      const next = this.waiting.shift();
      if (next === undefined) this.active--;
      else next();
    }
  }
}
