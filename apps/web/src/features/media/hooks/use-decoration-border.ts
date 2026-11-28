"use client";

import type { CSSProperties } from "react";

import { useAppearanceResource } from "./use-appearance-resource";

export function useDecorationBorder(
  path: string | null,
  authenticated = true,
): CSSProperties | undefined {
  const artwork = useAppearanceResource(path, authenticated);
  if (!artwork) return undefined;

  // Paint nine slices into the existing border box without filling its center.
  return {
    borderImageSource: `url("${artwork}")`,
    borderImageSlice: "23% 22%",
    borderImageWidth: "14px",
    borderImageRepeat: "round",
  };
}
