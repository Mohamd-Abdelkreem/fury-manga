import { publicEnvironment } from "@/config/public-environment";
import type { PublicCatalogImageKind } from "../model/public-catalog.types";

type EarlyArtwork = {
  url: string;
  expiresAt: number;
  response: Promise<Response | null>;
};

declare global {
  interface Window {
    __furyEarlyArtwork?: EarlyArtwork;
  }
}

export const publicArtworkUrl = (
  slug: string,
  kind: PublicCatalogImageKind,
) => {
  const api = publicEnvironment.NEXT_PUBLIC_API_URL.replace(/\/+$/u, "");
  const leaf = kind === "cover-card" ? "cover?size=card" : kind;
  return `${api}/content/works/${encodeURIComponent(slug)}/${leaf}`;
};

export const takeEarlyArtwork = (url: string) => {
  if (typeof window === "undefined") return undefined;
  const artwork = window.__furyEarlyArtwork;
  if (artwork?.url !== url) return undefined;
  delete window.__furyEarlyArtwork;
  return artwork.expiresAt > Date.now() ? artwork.response : undefined;
};
