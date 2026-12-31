BEGIN;
ALTER TABLE "advertising_settings"
  ADD COLUMN "banner_enabled" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "manga_banner_enabled" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "stories_banner_enabled" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "push_enabled" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "interstitial_enabled" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "popunder_enabled" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "push_minutes" INTEGER NOT NULL DEFAULT 10 CHECK ("push_minutes" BETWEEN 1 AND 1440),
  ADD COLUMN "interstitial_minutes" INTEGER NOT NULL DEFAULT 20 CHECK ("interstitial_minutes" BETWEEN 1 AND 1440),
  ADD COLUMN "popunder_minutes" INTEGER NOT NULL DEFAULT 30 CHECK ("popunder_minutes" BETWEEN 1 AND 1440),
  ADD COLUMN "updated_by" TEXT;
UPDATE "advertising_settings" SET "banner_enabled" = "home_banner_enabled";
COMMIT;
