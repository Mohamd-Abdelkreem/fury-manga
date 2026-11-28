BEGIN;

ALTER TABLE "users"
  ADD COLUMN "status_version" INTEGER NOT NULL DEFAULT 0,
  ADD CONSTRAINT "ck_users_status_version" CHECK ("status_version" >= 0);

CREATE INDEX "users_registration_order_idx" ON "users" ("created_at" DESC, "id");
CREATE INDEX "chapter_opens_trending_idx" ON "chapter_opens" ("occurred_at", "chapter_id");
CREATE INDEX "publication_events_recent_idx" ON "publication_events" ("occurred_at" DESC, "id");

CREATE TABLE "admin_user_notes" (
  "id" UUID PRIMARY KEY,
  "user_id" UUID NOT NULL REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "actor_id" UUID NOT NULL REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "content" VARCHAR(1000) NOT NULL CHECK (length(btrim("content")) > 0),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX "admin_user_notes_recent_idx" ON "admin_user_notes" ("user_id", "created_at" DESC, "id");

CREATE TABLE "user_status_events" (
  "id" UUID PRIMARY KEY,
  "user_id" UUID NOT NULL REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "actor_id" UUID NOT NULL REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "status" "user_status" NOT NULL,
  "version" INTEGER NOT NULL CHECK ("version" > 0),
  "reason" VARCHAR(1000),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ck_user_status_events_transition" CHECK (
    ("status" = 'ACTIVE' AND "reason" IS NULL)
    OR ("status" = 'SUSPENDED' AND "reason" IS NOT NULL AND length(btrim("reason")) > 0)
  )
);

CREATE UNIQUE INDEX "user_status_events_version_key" ON "user_status_events" ("user_id", "version");
CREATE INDEX "user_status_events_recent_idx" ON "user_status_events" ("user_id", "created_at" DESC, "id");

CREATE TYPE "support_kind" AS ENUM ('contact', 'issue');
CREATE TYPE "support_status" AS ENUM ('unread', 'open', 'resolved', 'archived');

CREATE TABLE "support_submissions" (
  "id" UUID PRIMARY KEY,
  "attempt_id" UUID NOT NULL,
  "fingerprint" CHAR(64) NOT NULL,
  "kind" "support_kind" NOT NULL,
  "user_id" UUID REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "name" VARCHAR(100),
  "email" VARCHAR(320),
  "subject" VARCHAR(160),
  "issue_type" VARCHAR(32),
  "affected_url" VARCHAR(2048),
  "message" VARCHAR(3000) NOT NULL,
  "status" "support_status" NOT NULL DEFAULT 'unread',
  "archived_from" "support_status",
  "internal_note" VARCHAR(1000),
  "version" INTEGER NOT NULL DEFAULT 0 CHECK ("version" >= 0),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "ck_support_submission_shape" CHECK (
    ("kind" = 'contact' AND "name" IS NOT NULL AND "email" IS NOT NULL AND "subject" IS NOT NULL
      AND "issue_type" IS NULL AND "affected_url" IS NULL AND length("message") >= 20)
    OR ("kind" = 'issue' AND "name" IS NULL AND "subject" IS NULL
      AND "issue_type" IS NOT NULL AND "affected_url" IS NOT NULL AND length("message") >= 30)
  ),
  CONSTRAINT "ck_support_archive_restore" CHECK (
    ("status" = 'archived' AND "archived_from" IN ('unread', 'open', 'resolved') AND "archived_from" IS NOT NULL)
    OR ("status" <> 'archived' AND "archived_from" IS NULL)
  )
);

CREATE UNIQUE INDEX "support_submissions_attempt_id_key" ON "support_submissions" ("attempt_id");
CREATE INDEX "support_inbox_recent_idx" ON "support_submissions" ("created_at" DESC, "id");
CREATE INDEX "support_inbox_status_recent_idx" ON "support_submissions" ("status", "created_at" DESC, "id");

COMMIT;
