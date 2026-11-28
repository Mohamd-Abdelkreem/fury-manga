import { expect, it } from "vitest";

import type { AppearanceDesignRecord } from "./appearance.queries.js";
import { resolveAppearanceSelections } from "./appearance.rules.js";

const frame: AppearanceDesignRecord = {
  id: "frame",
  type: "avatar_frame",
  status: "active",
  version: 0,
  mediaAsset: {
    id: "asset",
    sha256: null,
    byteLength: null,
    mediaClass: "AVATAR_FRAME",
    scope: "ADMIN",
    status: "AVAILABLE",
    width: 300,
    height: 300,
  },
};
const decoration: AppearanceDesignRecord = {
  ...frame,
  id: "decoration",
  type: "comment_decoration",
  mediaAsset: { ...frame.mediaAsset, mediaClass: "COMMENT_DECORATION" },
};
const frameSlot = {
  kind: "avatar_frame",
  version: 2,
  gift: frame,
  hasGrant: true,
} as const;
const decorationSlot = {
  kind: "comment_decoration",
  version: 5,
  gift: decoration,
  hasGrant: true,
} as const;

it("defaults both slots when there are no stored selections", () => {
  expect(resolveAppearanceSelections([])).toEqual({
    avatarFrame: { designId: null, version: 0 },
    commentDecoration: { designId: null, version: 0 },
  });
});

it("resolves both eligible designs with independent revisions", () => {
  expect(resolveAppearanceSelections([frameSlot, decorationSlot])).toEqual({
    avatarFrame: { designId: frame.id, version: 2 },
    commentDecoration: { designId: decoration.id, version: 5 },
  });
});

it.each<{
  label: string;
  gift: AppearanceDesignRecord | null;
  hasGrant: boolean;
}>([
  { label: "deliberate default", gift: null, hasGrant: false },
  { label: "wrong design kind", gift: decoration, hasGrant: true },
  {
    label: "wrong media class",
    gift: { ...frame, mediaAsset: decoration.mediaAsset },
    hasGrant: true,
  },
  {
    label: "removed media",
    gift: { ...frame, mediaAsset: { ...frame.mediaAsset, status: "REMOVED" } },
    hasGrant: true,
  },
  {
    label: "unavailable media",
    gift: {
      ...frame,
      mediaAsset: { ...frame.mediaAsset, status: "UNAVAILABLE" },
    },
    hasGrant: true,
  },
  {
    label: "archived design",
    gift: { ...frame, status: "archived" },
    hasGrant: true,
  },
  {
    label: "disabled design",
    gift: { ...frame, status: "disabled" },
    hasGrant: true,
  },
  { label: "revoked grant", gift: frame, hasGrant: false },
])(
  "falls back for $label without changing either slot's revision or the eligible decoration",
  ({ gift, hasGrant }) => {
    expect(
      resolveAppearanceSelections([
        { ...frameSlot, gift, hasGrant },
        decorationSlot,
      ]),
    ).toEqual({
      avatarFrame: { designId: null, version: 2 },
      commentDecoration: { designId: decoration.id, version: 5 },
    });
  },
);
