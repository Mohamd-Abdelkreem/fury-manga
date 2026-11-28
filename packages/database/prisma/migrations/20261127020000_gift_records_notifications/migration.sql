BEGIN;

CREATE TYPE "gift_tone" AS ENUM ('ember', 'gold', 'midnight');
CREATE TYPE "notification_source_type" AS ENUM ('gift_grant', 'chapter_publication');

ALTER TABLE "gift_designs"
  ADD COLUMN "starter_key" VARCHAR(80),
  ADD COLUMN "tone" "gift_tone",
  ADD CONSTRAINT "ck_gift_designs_starter_key_format"
    CHECK ("starter_key" ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  ADD CONSTRAINT "ck_gift_designs_decoration_tone"
    CHECK ("tone" IS NULL OR "type" = 'comment_decoration');
CREATE UNIQUE INDEX "gift_designs_starter_key_key" ON "gift_designs" ("starter_key");
CREATE INDEX "gift_designs_media_asset_id_idx" ON "gift_designs" ("media_asset_id");

ALTER TABLE "gift_grants"
  ADD CONSTRAINT "ck_gift_grants_revoking_actor_requires_time"
    CHECK ("revoked_by_user_id" IS NULL OR "revoked_at" IS NOT NULL);

CREATE TABLE "notifications" (
  "id" UUID PRIMARY KEY,
  "recipient_user_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "source_type" "notification_source_type" NOT NULL,
  "event_id" UUID NOT NULL,
  "destination_id" UUID NOT NULL,
  "title" VARCHAR(160) NOT NULL,
  "message" VARCHAR(500) NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "read_at" TIMESTAMPTZ(6),
  CONSTRAINT "ck_notifications_title_nonblank" CHECK (length(btrim("title")) > 0),
  CONSTRAINT "ck_notifications_message_nonblank" CHECK (length(btrim("message")) > 0),
  CONSTRAINT "ck_notifications_read_order" CHECK ("read_at" IS NULL OR "read_at" >= "created_at")
);
CREATE UNIQUE INDEX "notifications_recipient_source_event_key"
  ON "notifications" ("recipient_user_id", "source_type", "event_id");
CREATE INDEX "notifications_recipient_recent_idx"
  ON "notifications" ("recipient_user_id", "created_at" DESC, "id" DESC);
CREATE INDEX "notifications_recipient_unread_idx"
  ON "notifications" ("recipient_user_id", "created_at" DESC, "id" DESC) WHERE "read_at" IS NULL;

COMMIT;
