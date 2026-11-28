import { expect, it } from "vitest";

import { createGiftDesignInputSchema } from "./gift-design.schema.ts";
import { giftMediaClassForKind, giftTypeSchema } from "./gift-kind.ts";

it.each([
  ["avatar_frame", "comment_decoration"],
  ["comment_decoration", "avatar_frame"],
] as const)(
  "requires %s artwork for that gift kind and rejects swapping in %s",
  (kind, wrongClass) => {
    const parsed = createGiftDesignInputSchema.parse({
      type: kind,
      status: "active",
      name: "Gift",
      description: "Gift art",
      mediaAssetId: "0f55cc56-158e-4c04-9623-f250ae9c8527",
    });
    expect(giftMediaClassForKind(parsed.type)).toBe(kind);
    expect(giftMediaClassForKind(parsed.type)).not.toBe(wrongClass);
    expect(
      createGiftDesignInputSchema.safeParse({
        ...parsed,
        mediaClass: wrongClass,
      }).success,
    ).toBe(false);
  },
);

it.each(["user_avatar", "work_cover", "frame", null])(
  "rejects the unsupported kind %s at the shared boundary",
  (input) => {
    expect(giftTypeSchema.safeParse(input).success).toBe(false);
  },
);
