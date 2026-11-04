BEGIN;

-- P06 personal library relations. This migration is additive only: it creates empty
-- tables and their constraints, and reads, changes or backfills no existing row.

CREATE TABLE "bookmarks" (
  "user_id" UUID NOT NULL,
  "work_id" UUID NOT NULL,
  "saved_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "bookmarks_pkey" PRIMARY KEY ("user_id", "work_id")
);

CREATE TABLE "work_ratings" (
  "user_id" UUID NOT NULL,
  "work_id" UUID NOT NULL,
  "score" INTEGER NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "work_ratings_pkey" PRIMARY KEY ("user_id", "work_id"),
  CONSTRAINT "ck_work_ratings_score" CHECK ("score" BETWEEN 1 AND 5)
);

CREATE INDEX "bookmarks_user_saved_work_idx"
  ON "bookmarks"("user_id", "saved_at" DESC, "work_id");

CREATE INDEX "bookmarks_work_user_idx"
  ON "bookmarks"("work_id", "user_id");

CREATE INDEX "work_ratings_work_user_idx"
  ON "work_ratings"("work_id", "user_id");

ALTER TABLE "bookmarks"
  ADD CONSTRAINT "bookmarks_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "users"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "bookmarks"
  ADD CONSTRAINT "bookmarks_work_id_fkey"
  FOREIGN KEY ("work_id") REFERENCES "works"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "work_ratings"
  ADD CONSTRAINT "work_ratings_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "users"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "work_ratings"
  ADD CONSTRAINT "work_ratings_work_id_fkey"
  FOREIGN KEY ("work_id") REFERENCES "works"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

COMMIT;
