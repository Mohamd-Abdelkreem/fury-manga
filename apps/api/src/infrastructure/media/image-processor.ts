import type { MediaClass } from "@fury/contracts";

import { resizeAppearance } from "./appearance-rendition.js";
import { ANIMATED_IMAGE_LIMITS } from "./image-container.js";
import { MediaImageProcessingBusyException } from "./media.errors.js";
import { validateImage, type ValidatedImage } from "./image-validation.js";

/** Composition-owned capacity; no unbounded queue of encoded buffers/native jobs. */
export class ImageProcessor {
  private active = 0;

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
    return this.withCapacity(() => resizeAppearance(source, width));
  }

  private async withCapacity<T>(process: () => Promise<T>): Promise<T> {
    if (this.active >= ANIMATED_IMAGE_LIMITS.concurrent)
      throw new MediaImageProcessingBusyException();
    this.active++;
    try {
      const processed = await process();
      return processed;
    } finally {
      this.active--;
    }
  }
}
