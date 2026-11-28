import type { AppearanceRenditionPurpose } from "@fury/contracts";

export type AppearanceMediaClass =
  "user_avatar" | "avatar_frame" | "comment_decoration";

const widths = {
  user_avatar: { thumbnail: [48, 72, 96, 144], display: [104, 208] },
  avatar_frame: { thumbnail: [48, 72, 96, 144], display: [104, 208] },
  comment_decoration: {
    thumbnail: [240, 260, 480, 520],
    display: [320, 640, 768, 1536],
  },
} as const;

export const selectRenditionWidth = (
  mediaClass: AppearanceMediaClass,
  purpose: AppearanceRenditionPurpose,
  requestedPixels: number,
  sourceWidth: number,
): number => {
  const approvedWidths: readonly number[] = widths[mediaClass][purpose];
  const width =
    approvedWidths.find((preset) => preset >= requestedPixels) ??
    Math.max(...approvedWidths);
  return Math.min(width, sourceWidth);
};

const adminWidths = {
  avatar_frame: { thumbnail: 72, display: 104 },
  comment_decoration: { thumbnail: 260, display: 768 },
} as const;

export const adminRenditionWidth = (
  mediaClass: keyof typeof adminWidths,
  purpose: AppearanceRenditionPurpose,
  density: number,
): number => adminWidths[mediaClass][purpose] * density;
