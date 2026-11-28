import { createHash } from "node:crypto";

import sharp from "sharp";
import type { AppearanceRenditionPurpose } from "@fury/contracts";
import type { DatabaseClient, MediaAsset, Prisma } from "@fury/database";

import type { ImageProcessor } from "./image-processor.js";
import { MediaUnavailableException } from "./media.errors.js";
import { readVerifiedMedia } from "./media-read-integrity.js";
import type { MediaStorage } from "./media-storage.js";
import {
  selectRenditionWidth,
  type AppearanceMediaClass,
} from "./rendition-size.js";

export type AppearanceRendition = Readonly<{
  bytes: Buffer;
  contentType: "image/png" | "image/webp";
  width: number;
  height: number;
}>;

export type AppearanceRenditionSource = Pick<
  MediaAsset,
  "id" | "sha256" | "byteLength" | "width" | "height"
>;

const transformRevision = "appearance-lossless-1";

export const appearanceRenditionKey = (
  digest: string,
  purpose: AppearanceRenditionPurpose,
  width: number,
) =>
  createHash("sha256")
    .update([digest, purpose, width, transformRevision].join(":"))
    .digest("hex");

export const resizeAppearance = async (source: Buffer, width: number) => {
  const resized = sharp(source, { failOn: "error" }).rotate().resize({
    width,
    withoutEnlargement: true,
  });
  const png = await resized.clone().png().toBuffer();
  const webp = await resized.webp({ lossless: true }).toBuffer();
  return webp.length < png.length ? webp : png;
};

export class AppearanceRenditions {
  constructor(
    private readonly database: DatabaseClient,
    private readonly storage: MediaStorage,
    private readonly processor: ImageProcessor,
  ) {}

  async read(
    asset: AppearanceRenditionSource,
    mediaClass: AppearanceMediaClass,
    purpose: AppearanceRenditionPurpose,
    requestedPixels: number,
    transaction?: Prisma.TransactionClient,
  ): Promise<AppearanceRendition> {
    if (asset.width === null || asset.height === null || !asset.sha256)
      throw new MediaUnavailableException();
    const width = selectRenditionWidth(
      mediaClass,
      purpose,
      requestedPixels,
      asset.width,
    );
    const key = appearanceRenditionKey(asset.sha256, purpose, width);
    const rendition = await this.loadOrPrepare(asset, key, width, transaction);
    return rendition;
  }

  private async loadOrPrepare(
    asset: AppearanceRenditionSource,
    key: string,
    width: number,
    transaction?: Prisma.TransactionClient,
  ) {
    const existing = await this.storage.readAppearanceIfPresent(key);
    const bytes =
      existing ??
      (transaction
        ? await this.prepareLocked(transaction, asset, key, width)
        : await this.database.$transaction(
            (client) => this.prepareLocked(client, asset, key, width),
            { timeout: 15_000 },
          ));
    const metadata = await sharp(bytes).metadata();
    if (
      metadata.width !== width ||
      !metadata.height ||
      (metadata.format !== "png" && metadata.format !== "webp")
    ) {
      throw new MediaUnavailableException();
    }
    return {
      bytes,
      width,
      height: metadata.height,
      contentType:
        metadata.format === "png"
          ? ("image/png" as const)
          : ("image/webp" as const),
    };
  }

  private async prepareLocked(
    transaction: Prisma.TransactionClient,
    asset: AppearanceRenditionSource,
    key: string,
    width: number,
  ) {
    await transaction.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('appearance-rendition'), hashtext(${key}))`;
    const published = await this.storage.readAppearanceIfPresent(key);
    if (published !== null) return published;
    const master = await readVerifiedMedia(this.storage, asset);
    const bytes = await this.processor.resizeAppearance(master, width);
    await this.storage.publishAppearance(key, bytes);
    return bytes;
  }
}
