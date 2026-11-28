import { expect, it } from "vitest";

import { adminRenditionWidth, selectRenditionWidth } from "./rendition-size.js";

it("selects measured picker and worn-frame widths at 1× and 2×", () => {
  expect(selectRenditionWidth("avatar_frame", "thumbnail", 44, 1254)).toBe(48);
  expect(selectRenditionWidth("avatar_frame", "thumbnail", 90, 1254)).toBe(96);
  expect(selectRenditionWidth("avatar_frame", "display", 104, 1254)).toBe(104);
  expect(selectRenditionWidth("avatar_frame", "display", 208, 1254)).toBe(208);
  expect(adminRenditionWidth("avatar_frame", "thumbnail", 2)).toBe(144);
});

it("rounds up within the wide comment presets and caps at source width", () => {
  expect(selectRenditionWidth("comment_decoration", "display", 316, 1672)).toBe(
    320,
  );
  expect(selectRenditionWidth("comment_decoration", "display", 632, 1672)).toBe(
    640,
  );
  expect(selectRenditionWidth("comment_decoration", "display", 768, 1672)).toBe(
    768,
  );
  expect(
    selectRenditionWidth("comment_decoration", "display", 1536, 1200),
  ).toBe(1200);
  expect(selectRenditionWidth("user_avatar", "thumbnail", 96, 24)).toBe(24);
});
