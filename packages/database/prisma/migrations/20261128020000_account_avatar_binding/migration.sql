BEGIN;

CREATE TABLE "account_avatar_bindings" (
  "user_id" UUID NOT NULL,
  "asset_id" UUID,
  "version" INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT "account_avatar_bindings_pkey" PRIMARY KEY ("user_id"),
  CONSTRAINT "account_avatar_bindings_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "account_avatar_bindings_asset_id_fkey"
    FOREIGN KEY ("asset_id") REFERENCES "media_assets"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "ck_account_avatar_bindings_version_nonnegative" CHECK ("version" >= 0)
);

CREATE INDEX "account_avatar_bindings_asset_id_idx" ON "account_avatar_bindings" ("asset_id");

COMMIT;
