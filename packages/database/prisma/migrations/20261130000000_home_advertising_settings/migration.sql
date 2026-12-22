BEGIN;

CREATE TABLE "advertising_settings" (
  "id" INTEGER NOT NULL DEFAULT 1,
  "global_enabled" BOOLEAN NOT NULL DEFAULT FALSE,
  "home_banner_enabled" BOOLEAN NOT NULL DEFAULT FALSE,
  "version" INTEGER NOT NULL DEFAULT 0,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "advertising_settings_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ck_advertising_settings_singleton" CHECK ("id" = 1),
  CONSTRAINT "ck_advertising_settings_version" CHECK ("version" >= 0)
);

INSERT INTO "advertising_settings" DEFAULT VALUES;

COMMIT;
