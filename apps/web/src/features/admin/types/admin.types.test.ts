import { describe, expect, expectTypeOf, it } from "vitest";

import type { UserRole, WorkType } from "@fury/contracts";

import {
  ADMIN_COMMENT_STATUS_LABELS,
  type AdminUserRole,
  type AdminWorkType,
} from "./admin.types";

describe("admin contract type boundary", () => {
  it("gives owner deletion its own moderation status label", () => {
    expect(ADMIN_COMMENT_STATUS_LABELS.author_deleted).toBe(
      "محذوف بواسطة الكاتب",
    );
    expect(ADMIN_COMMENT_STATUS_LABELS.hidden).toBe("مخفي من الإدارة");
  });

  it("derives canonical Work and lowercase role values from shared contracts", () => {
    expectTypeOf<AdminWorkType>().toEqualTypeOf<WorkType>();
    expectTypeOf<AdminUserRole>().toEqualTypeOf<Lowercase<UserRole>>();
  });
});
