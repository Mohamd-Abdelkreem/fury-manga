BEGIN;

CREATE TABLE "account_appearance_slots" (
  "user_id" UUID NOT NULL,
  "kind" "gift_type" NOT NULL,
  "gift_id" UUID,
  "version" INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT "account_appearance_slots_pkey" PRIMARY KEY ("user_id", "kind"),
  CONSTRAINT "account_appearance_slots_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "account_appearance_slots_gift_id_fkey"
    FOREIGN KEY ("gift_id") REFERENCES "gift_designs"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "ck_account_appearance_slots_version_nonnegative" CHECK ("version" >= 0)
);

CREATE INDEX "account_appearance_slots_gift_id_idx" ON "account_appearance_slots" ("gift_id");

-- Preserve the legacy revision for both slots, including default choices.
-- Retain the original row for selections that cannot be migrated as eligible.
INSERT INTO "account_appearance_slots" ("user_id", "kind", "gift_id", "version")
SELECT legacy."user_id", choice.kind, eligible."id", legacy."version"
FROM "user_appearance_selections" legacy
CROSS JOIN LATERAL (VALUES
  ('avatar_frame'::"gift_type", legacy."avatar_frame_gift_id"),
  ('comment_decoration'::"gift_type", legacy."comment_decoration_gift_id")
) choice(kind, gift_id)
LEFT JOIN (
  SELECT design."id", design."type", grant_row."user_id"
  FROM "gift_designs" design
  JOIN "gift_grants" grant_row
    ON grant_row."gift_id" = design."id" AND grant_row."revoked_at" IS NULL
  JOIN "media_assets" asset
    ON asset."id" = design."media_asset_id"
    AND asset."media_class"::text = design."type"::text
    AND asset."scope" = 'admin' AND asset."status" = 'available'
  WHERE design."status" = 'active'
) eligible
  ON eligible."id" = choice.gift_id
  AND eligible."type" = choice.kind
  AND eligible."user_id" = legacy."user_id";

COMMIT;
