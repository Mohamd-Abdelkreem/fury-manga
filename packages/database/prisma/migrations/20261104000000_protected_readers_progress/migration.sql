BEGIN;

-- P07 protected reader progress and deliberate visit facts. This migration is
-- additive only: it creates empty tables, their constraints, the acceptance
-- sequence and their indexes, and reads, changes or backfills no existing row.
-- No fixture percentage, visit, completion or history is fabricated.

-- The acceptance order is a dedicated sequence so the order of accepted reading
-- changes is a database fact. A rolled-back allocation leaves a sequence gap and
-- no accepted state.
CREATE SEQUENCE "reading_progress_accepted_order_seq"
  AS BIGINT
  START WITH 1
  INCREMENT BY 1;

CREATE TABLE "reading_progress" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "user_id" UUID NOT NULL,
  "chapter_id" UUID NOT NULL,
  "version" INTEGER NOT NULL,
  "locator" JSONB NOT NULL,
  "percentage" DOUBLE PRECISION NOT NULL,
  "completed_at" TIMESTAMPTZ(6),
  "accepted_order" BIGINT NOT NULL DEFAULT nextval('reading_progress_accepted_order_seq'::regclass),
  "updated_at" TIMESTAMPTZ(6) NOT NULL,
  "last_command_id" UUID NOT NULL,
  "last_command_hash" CHAR(64) NOT NULL,
  CONSTRAINT "reading_progress_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "reading_progress_user_chapter_key" UNIQUE ("user_id", "chapter_id"),
  CONSTRAINT "reading_progress_accepted_order_key" UNIQUE ("accepted_order"),
  CONSTRAINT "ck_reading_progress_version" CHECK ("version" >= 0),
  CONSTRAINT "ck_reading_progress_accepted_order" CHECK ("accepted_order" > 0),
  -- A percentage is a finite measurement. PostgreSQL orders NaN above every other
  -- value, so the range rejects NaN as well as an infinite percentage.
  CONSTRAINT "ck_reading_progress_percentage"
    CHECK (
      "percentage" BETWEEN 0 AND 100
      AND "percentage" <> 'NaN'::DOUBLE PRECISION
    ),
  CONSTRAINT "ck_reading_progress_command_hash"
    CHECK (("last_command_hash")::TEXT ~ '^[0-9a-f]{64}$'),
  -- The locator keeps no protected content and no pixel-level history. The
  -- database enforces its kind and basic shape; current page or block membership
  -- and relative bounds remain the shared schema's and the service's checks.
  CONSTRAINT "ck_reading_progress_locator_kind"
    CHECK (
      jsonb_typeof("locator" -> 'kind') = 'string'
      AND ("locator" ->> 'kind') IN ('illustrated', 'text')
    ),
  CONSTRAINT "ck_reading_progress_locator_shape"
    CHECK (
      CASE ("locator" ->> 'kind')
        WHEN 'illustrated' THEN
          jsonb_typeof("locator" -> 'pageId') = 'string'
          AND ("locator" ->> 'pageId') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
          AND jsonb_typeof("locator" -> 'assetId') = 'string'
          AND ("locator" ->> 'assetId') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
          AND jsonb_typeof("locator" -> 'offset') = 'number'
          AND CASE
            WHEN jsonb_typeof("locator" -> 'offset') = 'number'
            THEN ("locator" ->> 'offset')::DOUBLE PRECISION BETWEEN 0 AND 1
            ELSE FALSE
          END
        WHEN 'text' THEN
          jsonb_typeof("locator" -> 'documentDigest') = 'string'
          AND ("locator" ->> 'documentDigest') ~ '^[0-9a-f]{64}$'
          AND jsonb_typeof("locator" -> 'blockDigest') = 'string'
          AND ("locator" ->> 'blockDigest') ~ '^[0-9a-f]{64}$'
          AND jsonb_typeof("locator" -> 'blockIndex') = 'number'
          AND CASE
            WHEN jsonb_typeof("locator" -> 'blockIndex') = 'number'
            THEN ("locator" ->> 'blockIndex')::NUMERIC BETWEEN 0 AND 499
              AND ("locator" ->> 'blockIndex')::NUMERIC
                = TRUNC(("locator" ->> 'blockIndex')::NUMERIC)
            ELSE FALSE
          END
          AND jsonb_typeof("locator" -> 'offset') = 'number'
          AND CASE
            WHEN jsonb_typeof("locator" -> 'offset') = 'number'
            THEN ("locator" ->> 'offset')::DOUBLE PRECISION BETWEEN 0 AND 1
            ELSE FALSE
          END
        ELSE FALSE
      END
    )
);

CREATE TABLE "chapter_opens" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "user_id" UUID NOT NULL,
  "chapter_id" UUID NOT NULL,
  "visit_id" UUID NOT NULL,
  "occurred_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "chapter_opens_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "chapter_opens_user_visit_key" UNIQUE ("user_id", "visit_id")
);

CREATE INDEX "reading_progress_user_order_idx"
  ON "reading_progress"("user_id", "accepted_order" DESC);

CREATE INDEX "chapter_opens_occurred_chapter_idx"
  ON "chapter_opens"("occurred_at", "chapter_id");

ALTER TABLE "reading_progress"
  ADD CONSTRAINT "reading_progress_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "users"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "reading_progress"
  ADD CONSTRAINT "reading_progress_chapter_id_fkey"
  FOREIGN KEY ("chapter_id") REFERENCES "chapters"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "chapter_opens"
  ADD CONSTRAINT "chapter_opens_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "users"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "chapter_opens"
  ADD CONSTRAINT "chapter_opens_chapter_id_fkey"
  FOREIGN KEY ("chapter_id") REFERENCES "chapters"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

COMMIT;
