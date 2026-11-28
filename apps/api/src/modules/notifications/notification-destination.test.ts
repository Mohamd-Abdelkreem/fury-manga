import { expect, it } from "vitest";

import { notificationDestination } from "./notification-destination.js";

it("maps the two gift kinds to their local settings sections", () => {
  expect(
    notificationDestination({ type: "gift_grant", giftType: "avatar_frame" }),
  ).toBe("/settings?section=avatar-frame");
  expect(
    notificationDestination({
      type: "gift_grant",
      giftType: "comment_decoration",
    }),
  ).toBe("/settings?section=comment-decoration");
});

it("maps a visible chapter to its internal route and omits unavailable or malformed targets", () => {
  expect(
    notificationDestination({
      type: "chapter_publication",
      chapter: { workSlug: "solar-drake", segment: "07" },
    }),
  ).toBe("/story/solar-drake/chapter/07");
  expect(
    notificationDestination({ type: "chapter_publication", chapter: null }),
  ).toBeNull();
  expect(
    notificationDestination({
      type: "chapter_publication",
      chapter: { workSlug: "//outside.test", segment: "07" },
    }),
  ).toBeNull();
  expect(
    notificationDestination({
      type: "chapter_publication",
      chapter: { workSlug: "fury", segment: "../other" },
    }),
  ).toBeNull();
});
