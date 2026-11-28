import { expect, it } from "vitest";

import { SelectionIntents } from "./selection-intent";

it("keeps the latest pending frame after an earlier acknowledgment and handles decoration independently", () => {
  const intents = new SelectionIntents();
  expect(intents.enqueue("avatar_frame", { designId: "A" })).toBe(true);
  expect(intents.enqueue("avatar_frame", { designId: "B" })).toBe(false);
  expect(intents.enqueue("avatar_frame", { designId: "C" })).toBe(false);
  expect(intents.enqueue("comment_decoration", { designId: "D" })).toBe(true);
  expect(intents.advance("avatar_frame")).toEqual({ designId: "C" });
  expect(intents.advance("comment_decoration")).toBeNull();
  expect(intents.idle).toBe(false);
  intents.clear();
  expect(intents.advance("avatar_frame")).toBeNull();
  expect(intents.idle).toBe(true);
});
