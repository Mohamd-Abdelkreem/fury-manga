BEGIN;

-- CreateEnum
CREATE TYPE "community_comment_visibility" AS ENUM ('visible', 'hidden', 'author_deleted');

-- CreateEnum
CREATE TYPE "community_report_reason" AS ENUM ('abuse', 'inappropriate', 'spoiler', 'spam', 'other');

-- CreateEnum
CREATE TYPE "community_report_status" AS ENUM ('open', 'under_review', 'resolved', 'dismissed');

-- CreateEnum
CREATE TYPE "community_report_outcome" AS ENUM ('comment_hidden', 'no_violation', 'duplicate', 'user_reviewed');

-- CreateEnum
CREATE TYPE "community_moderation_event_kind" AS ENUM ('hide', 'restore', 'review', 'resolve', 'dismiss');

-- CreateEnum
CREATE TYPE "community_operation" AS ENUM ('createComment', 'editComment', 'deleteOwnComment', 'setLike', 'fileReport', 'setVisibility', 'startReview', 'dismissReport', 'resolveReports');

-- CreateEnum
CREATE TYPE "community_command_state" AS ENUM ('committed', 'closed');

-- CreateTable
CREATE TABLE "community_comments" (
    "id" UUID NOT NULL,
    "author_id" UUID NOT NULL,
    "work_id" UUID,
    "chapter_id" UUID,
    "body" TEXT NOT NULL,
    "visibility" "community_comment_visibility" NOT NULL DEFAULT 'visible',
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "community_comments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "community_comment_likes" (
    "user_id" UUID NOT NULL,
    "comment_id" UUID NOT NULL,
    "liked" BOOLEAN NOT NULL,
    "version" INTEGER NOT NULL,

    CONSTRAINT "community_comment_likes_pkey" PRIMARY KEY ("user_id","comment_id")
);

-- CreateTable
CREATE TABLE "community_comment_reports" (
    "id" UUID NOT NULL,
    "comment_id" UUID NOT NULL,
    "reporter_id" UUID NOT NULL,
    "reason" "community_report_reason" NOT NULL,
    "description" TEXT,
    "reported_body" TEXT NOT NULL,
    "reported_comment_version" INTEGER NOT NULL,
    "status" "community_report_status" NOT NULL DEFAULT 'open',
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "outcome" "community_report_outcome",
    "resolution_note" TEXT,
    "closed_by" UUID,
    "closed_at" TIMESTAMPTZ(6),

    CONSTRAINT "community_comment_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "community_moderation_events" (
    "id" UUID NOT NULL,
    "actor_id" UUID NOT NULL,
    "comment_id" UUID NOT NULL,
    "report_id" UUID,
    "command_id" UUID NOT NULL,
    "at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "kind" "community_moderation_event_kind" NOT NULL,
    "from_state" TEXT NOT NULL,
    "to_state" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "reason" TEXT,
    "outcome" "community_report_outcome",
    "note" TEXT,

    CONSTRAINT "community_moderation_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "community_command_receipts" (
    "actor_id" UUID NOT NULL,
    "command_id" UUID NOT NULL,
    "operation" "community_operation" NOT NULL,
    "state" "community_command_state" NOT NULL,
    "decided_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "digest" CHAR(64),
    "comment_id" UUID,
    "report_id" UUID,
    "version" INTEGER,

    CONSTRAINT "community_command_receipts_pkey" PRIMARY KEY ("actor_id","command_id")
);

-- CreateIndex
CREATE INDEX "community_comments_work_order_idx" ON "community_comments"("work_id", "created_at" DESC, "id" DESC);

-- CreateIndex
CREATE INDEX "community_comments_chapter_order_idx" ON "community_comments"("chapter_id", "created_at" DESC, "id" DESC);

-- CreateIndex
CREATE INDEX "community_comments_author_idx" ON "community_comments"("author_id");

-- CreateIndex
CREATE INDEX "community_comments_visibility_order_idx" ON "community_comments"("visibility", "created_at" DESC, "id" DESC);

-- CreateIndex
CREATE INDEX "community_comments_order_idx" ON "community_comments"("created_at" DESC, "id" DESC);

-- CreateIndex
CREATE INDEX "community_reports_comment_order_idx" ON "community_comment_reports"("comment_id", "created_at" DESC, "id" DESC);

-- CreateIndex
CREATE INDEX "community_reports_status_order_idx" ON "community_comment_reports"("status", "created_at" DESC, "id" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "community_reports_id_comment_key" ON "community_comment_reports"("id", "comment_id");

-- CreateIndex
CREATE INDEX "community_events_actor_command_idx" ON "community_moderation_events"("actor_id", "command_id");

-- CreateIndex
CREATE INDEX "community_events_comment_order_idx" ON "community_moderation_events"("comment_id", "at" DESC, "id" DESC);

-- AddForeignKey
ALTER TABLE "community_comments" ADD CONSTRAINT "community_comments_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "community_comments" ADD CONSTRAINT "community_comments_work_id_fkey" FOREIGN KEY ("work_id") REFERENCES "works"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "community_comments" ADD CONSTRAINT "community_comments_chapter_id_fkey" FOREIGN KEY ("chapter_id") REFERENCES "chapters"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "community_comment_likes" ADD CONSTRAINT "community_comment_likes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "community_comment_likes" ADD CONSTRAINT "community_comment_likes_comment_id_fkey" FOREIGN KEY ("comment_id") REFERENCES "community_comments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "community_comment_reports" ADD CONSTRAINT "community_comment_reports_comment_id_fkey" FOREIGN KEY ("comment_id") REFERENCES "community_comments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "community_comment_reports" ADD CONSTRAINT "community_comment_reports_reporter_id_fkey" FOREIGN KEY ("reporter_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "community_comment_reports" ADD CONSTRAINT "community_comment_reports_closed_by_fkey" FOREIGN KEY ("closed_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "community_moderation_events" ADD CONSTRAINT "community_moderation_events_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "community_moderation_events" ADD CONSTRAINT "community_moderation_events_comment_id_fkey" FOREIGN KEY ("comment_id") REFERENCES "community_comments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "community_moderation_events" ADD CONSTRAINT "community_moderation_events_report_id_comment_id_fkey" FOREIGN KEY ("report_id", "comment_id") REFERENCES "community_comment_reports"("id", "comment_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "community_command_receipts" ADD CONSTRAINT "community_command_receipts_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "community_command_receipts" ADD CONSTRAINT "community_command_receipts_comment_id_fkey" FOREIGN KEY ("comment_id") REFERENCES "community_comments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "community_command_receipts" ADD CONSTRAINT "community_command_receipts_report_id_comment_id_fkey" FOREIGN KEY ("report_id", "comment_id") REFERENCES "community_comment_reports"("id", "comment_id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- PostgreSQL counts UTF-8 scalars. Supplementary scalars each consume two
-- UTF-16 units. A value above the UTF-8 byte bound cannot fit the wire limit.
CREATE FUNCTION community_utf16_length(candidate text) RETURNS integer
LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE
RETURN CASE WHEN octet_length(candidate) > 3000 THEN 1001 ELSE
  (SELECT coalesce(sum(CASE WHEN ascii(scalar) > 65535 THEN 2 ELSE 1 END), 0)::integer
   FROM unnest(string_to_array(candidate, NULL)) AS scalars(scalar))
END;

CREATE FUNCTION community_is_canonical_text(candidate text) RETURNS boolean
LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE
RETURN community_utf16_length(candidate) BETWEEN 1 AND 1000
  AND candidate = btrim(candidate, U&'\0009\000A\000B\000C\000D\0020\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF');

ALTER TABLE community_comments
  ADD CONSTRAINT ck_community_comment_target CHECK (num_nonnulls(work_id, chapter_id) = 1),
  ADD CONSTRAINT ck_community_comment_body CHECK (community_is_canonical_text(body)),
  ADD CONSTRAINT ck_community_comment_version CHECK (version > 0);

ALTER TABLE community_comment_likes
  ADD CONSTRAINT ck_community_like_version CHECK (version > 0);

CREATE INDEX community_likes_count_idx ON community_comment_likes (comment_id) WHERE liked;

ALTER TABLE community_comment_reports
  ADD CONSTRAINT ck_community_report_versions CHECK (version > 0 AND reported_comment_version > 0),
  ADD CONSTRAINT ck_community_report_text CHECK (
    community_is_canonical_text(reported_body)
    AND (description IS NULL OR community_is_canonical_text(description))
    AND (resolution_note IS NULL OR community_is_canonical_text(resolution_note))
  ),
  ADD CONSTRAINT ck_community_report_state CHECK ((
    CASE WHEN status IN ('open', 'under_review')
      THEN outcome IS NULL AND closed_by IS NULL AND closed_at IS NULL AND resolution_note IS NULL
      ELSE outcome IS NOT NULL AND closed_by IS NOT NULL AND closed_at IS NOT NULL
        AND (status <> 'dismissed' OR outcome = 'no_violation')
    END
  ) IS TRUE);

CREATE UNIQUE INDEX community_reports_active_pair_key
  ON community_comment_reports (reporter_id, comment_id)
  WHERE status IN ('open', 'under_review');

ALTER TABLE community_moderation_events
  ADD CONSTRAINT ck_community_event_version CHECK (version > 0),
  ADD CONSTRAINT ck_community_event_text CHECK (
    (reason IS NULL OR community_is_canonical_text(reason))
    AND (note IS NULL OR community_is_canonical_text(note))
  ),
  ADD CONSTRAINT ck_community_event_transition CHECK ((
    CASE kind
      WHEN 'hide' THEN report_id IS NULL AND from_state = 'visible' AND to_state = 'hidden'
        AND reason IS NOT NULL AND outcome IS NULL AND note IS NULL
      WHEN 'restore' THEN report_id IS NULL AND from_state = 'hidden' AND to_state = 'visible'
        AND reason IS NULL AND outcome IS NULL AND note IS NULL
      WHEN 'review' THEN report_id IS NOT NULL AND from_state = 'open' AND to_state = 'under_review'
        AND reason IS NULL AND outcome IS NULL AND note IS NULL
      WHEN 'resolve' THEN report_id IS NOT NULL AND from_state IN ('open', 'under_review')
        AND to_state = 'resolved' AND reason IS NULL AND outcome IS NOT NULL
      WHEN 'dismiss' THEN report_id IS NOT NULL AND from_state IN ('open', 'under_review')
        AND to_state = 'dismissed' AND reason IS NULL AND outcome = 'no_violation'
    END
  ) IS TRUE);

CREATE UNIQUE INDEX community_events_comment_version_key
  ON community_moderation_events (comment_id, version) WHERE report_id IS NULL;
CREATE UNIQUE INDEX community_events_report_version_key
  ON community_moderation_events (report_id, version) WHERE report_id IS NOT NULL;

ALTER TABLE community_command_receipts
  ADD CONSTRAINT ck_community_receipt_state CHECK ((
    CASE state
      WHEN 'closed' THEN num_nonnulls(digest, comment_id, report_id, version) = 0
      WHEN 'committed' THEN digest IS NOT NULL AND digest ~ '^[0-9a-f]{64}$'
        AND comment_id IS NOT NULL AND CASE operation
          WHEN 'setLike' THEN report_id IS NULL AND version >= 0
          WHEN 'fileReport' THEN report_id IS NOT NULL AND version > 0
          WHEN 'startReview' THEN report_id IS NOT NULL AND version > 0
          WHEN 'dismissReport' THEN report_id IS NOT NULL AND version > 0
          WHEN 'resolveReports' THEN (report_id IS NULL AND version IS NULL)
            OR (report_id IS NOT NULL AND version > 0)
          ELSE report_id IS NULL AND version > 0
        END
    END
  ) IS TRUE);

-- Commands identify the parent before acquiring locks, so retained identity
-- and captured evidence must survive subsequent updates to the rows.
CREATE FUNCTION prevent_community_comment_identity_change() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF ROW(NEW.id, NEW.author_id, NEW.work_id, NEW.chapter_id)
     IS DISTINCT FROM ROW(OLD.id, OLD.author_id, OLD.work_id, OLD.chapter_id) THEN
    RAISE EXCEPTION 'Community comment identity is immutable'
      USING ERRCODE = '23514', CONSTRAINT = 'ck_community_comment_identity';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER community_comment_identity_immutable
  BEFORE UPDATE OF id, author_id, work_id, chapter_id ON community_comments
  FOR EACH ROW EXECUTE FUNCTION prevent_community_comment_identity_change();

CREATE FUNCTION prevent_community_report_evidence_change() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF ROW(NEW.id, NEW.comment_id, NEW.reporter_id, NEW.reason, NEW.description,
         NEW.reported_body, NEW.reported_comment_version)
     IS DISTINCT FROM ROW(OLD.id, OLD.comment_id, OLD.reporter_id, OLD.reason, OLD.description,
                          OLD.reported_body, OLD.reported_comment_version) THEN
    RAISE EXCEPTION 'Community report evidence is immutable'
      USING ERRCODE = '23514', CONSTRAINT = 'ck_community_report_evidence';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER community_report_evidence_immutable
  BEFORE UPDATE OF id, comment_id, reporter_id, reason, description, reported_body, reported_comment_version
  ON community_comment_reports
  FOR EACH ROW EXECUTE FUNCTION prevent_community_report_evidence_change();

COMMIT;
