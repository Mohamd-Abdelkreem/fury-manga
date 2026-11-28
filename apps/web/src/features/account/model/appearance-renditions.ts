import type {
  AppearanceRenditionPurpose,
  CommentArtwork,
} from "@fury/contracts";

const density = () =>
  typeof window !== "undefined" && window.devicePixelRatio > 1 ? "2" : "1";

const options = (
  version: number,
  purpose: AppearanceRenditionPurpose,
  layout: "compact" | "standard",
) =>
  new URLSearchParams({
    version: String(version),
    purpose,
    layout,
    density: density(),
  }).toString();

export const avatarRenditionPath = (
  version: number,
  purpose: AppearanceRenditionPurpose,
) => `/users/me/avatar/rendition?${options(version, purpose, "compact")}`;

export const designRenditionPath = (
  design: { id: string; version: number },
  purpose: AppearanceRenditionPurpose,
  layout: "compact" | "standard" = "compact",
) =>
  `/users/me/appearance/inventory/${design.id}/rendition?${options(design.version, purpose, layout)}`;

export const commentRenditionPath = (artwork: CommentArtwork) =>
  `${artwork.path}?${new URLSearchParams({ revision: artwork.revision, density: density(), layout: "compact" })}`;
