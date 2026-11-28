BEGIN;

-- Keep the known development ledger row intact. A clean replay, including a
-- Prisma shadow database, needs the same starting schema before the additive DDL.
DO $$
DECLARE
  legacy_checksum text;
  legacy_tables integer;
BEGIN
  IF to_regclass('public._prisma_migrations') IS NOT NULL THEN
    SELECT checksum INTO legacy_checksum
      FROM public._prisma_migrations
      WHERE migration_name = '20261127000000_gifts_appearance_media'
        AND finished_at IS NOT NULL AND rolled_back_at IS NULL;
  END IF;

  SELECT count(*) INTO legacy_tables
    FROM pg_class
    WHERE relnamespace = 'public'::regnamespace AND relkind = 'r'
      AND relname IN ('gift_designs', 'gift_grants', 'user_appearance_selections');

  IF legacy_checksum IS NOT NULL THEN
    IF legacy_checksum <> '629caf881cf69e84f4ac60e832dfff87ded9d904a69ef6b66c94064736b0d2ee'
      OR legacy_tables <> 3
      OR to_regtype('public.gift_type') IS NULL
      OR to_regtype('public.gift_status') IS NULL THEN
      RAISE EXCEPTION 'Unrecognized legacy gift migration or schema; compare the catalog before continuing';
    END IF;
    RETURN;
  END IF;

  IF legacy_tables <> 0 OR to_regtype('public.gift_type') IS NOT NULL
    OR to_regtype('public.gift_status') IS NOT NULL THEN
    RAISE EXCEPTION 'Gift schema exists without the verified legacy migration';
  END IF;

  CREATE TYPE "gift_type" AS ENUM ('avatar_frame', 'comment_decoration');
  CREATE TYPE "gift_status" AS ENUM ('active', 'disabled', 'archived');

  CREATE TABLE "gift_designs" (
    "id" UUID PRIMARY KEY,
    "slug" VARCHAR(80) NOT NULL UNIQUE,
    "name" VARCHAR(120) NOT NULL,
    "description" VARCHAR(300) NOT NULL,
    "type" "gift_type" NOT NULL,
    "status" "gift_status" NOT NULL DEFAULT 'active',
    "media_asset_id" UUID NOT NULL REFERENCES "media_assets"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "version" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    CONSTRAINT "ck_gift_designs_slug_nonblank" CHECK (length(btrim("slug")) BETWEEN 1 AND 80),
    CONSTRAINT "ck_gift_designs_name_nonblank" CHECK (length(btrim("name")) BETWEEN 1 AND 120),
    CONSTRAINT "ck_gift_designs_description_nonblank" CHECK (length(btrim("description")) BETWEEN 1 AND 300),
    CONSTRAINT "ck_gift_designs_version_nonnegative" CHECK ("version" >= 0)
  );
  CREATE INDEX "gift_designs_type_status_order_idx"
    ON "gift_designs" ("type", "status", "sort_order", "created_at" DESC, "id");

  CREATE TABLE "gift_grants" (
    "id" UUID PRIMARY KEY,
    "gift_id" UUID NOT NULL REFERENCES "gift_designs"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "user_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "granted_by_user_id" UUID REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "reason" VARCHAR(300) NOT NULL,
    "granted_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revoked_at" TIMESTAMPTZ(6),
    "revoked_by_user_id" UUID REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "ck_gift_grants_reason_nonblank" CHECK (length(btrim("reason")) BETWEEN 1 AND 300),
    CONSTRAINT "ck_gift_grants_revoked_order" CHECK ("revoked_at" IS NULL OR "revoked_at" >= "granted_at")
  );
  CREATE UNIQUE INDEX "gift_grants_active_user_gift_key"
    ON "gift_grants" ("user_id", "gift_id") WHERE "revoked_at" IS NULL;
  CREATE INDEX "gift_grants_gift_active_idx" ON "gift_grants" ("gift_id", "revoked_at");
  CREATE INDEX "gift_grants_user_active_idx"
    ON "gift_grants" ("user_id", "revoked_at", "granted_at" DESC, "id");

  -- Keep the imported storage shape available for the later appearance migration.
  CREATE TABLE "user_appearance_selections" (
    "user_id" UUID PRIMARY KEY REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "avatar_frame_gift_id" UUID REFERENCES "gift_designs"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "comment_decoration_gift_id" UUID REFERENCES "gift_designs"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "version" INTEGER NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    CONSTRAINT "ck_user_appearance_selections_version_nonnegative" CHECK ("version" >= 0)
  );
END $$;

COMMIT;
