BEGIN;

ALTER TABLE "gift_designs"
    ADD COLUMN "create_actor_id" UUID,
    ADD COLUMN "create_command_id" UUID,
    ADD COLUMN "create_fingerprint" CHAR(64),
    ADD CONSTRAINT "gift_designs_create_actor_id_fkey" FOREIGN KEY ("create_actor_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT "gift_designs_create_command_complete" CHECK (num_nonnulls("create_actor_id", "create_command_id", "create_fingerprint") IN (0, 3));
CREATE UNIQUE INDEX "gift_designs_create_command_key" ON "gift_designs" ("create_actor_id", "create_command_id");
CREATE INDEX "gift_designs_order_idx" ON "gift_designs" ("sort_order", "created_at" DESC, "id");

ALTER TABLE "gift_grants"
    ADD COLUMN "revocation_reason" VARCHAR(300),
    ADD CONSTRAINT "gift_grants_revocation_reason_requires_revocation" CHECK ("revocation_reason" IS NULL OR "revoked_at" IS NOT NULL);
CREATE INDEX "gift_grants_history_idx" ON "gift_grants" ("granted_at" DESC, "id" DESC);
CREATE INDEX "gift_grants_gift_history_idx" ON "gift_grants" ("gift_id", "granted_at" DESC, "id" DESC);
CREATE INDEX "gift_grants_user_history_idx" ON "gift_grants" ("user_id", "granted_at" DESC, "id" DESC);

ALTER TABLE "notifications"
    ADD COLUMN "gift_name" VARCHAR(120),
    ADD COLUMN "gift_type" "gift_type",
    ADD COLUMN "gift_media_asset_id" UUID,
    ADD CONSTRAINT "notifications_gift_media_asset_id_fkey" FOREIGN KEY ("gift_media_asset_id") REFERENCES "media_assets"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT "notifications_gift_snapshot_complete" CHECK (
        num_nonnulls("gift_name", "gift_type", "gift_media_asset_id") = 0
        OR ("source_type" = 'gift_grant' AND num_nonnulls("gift_name", "gift_type", "gift_media_asset_id") = 3)
    );
CREATE INDEX "notifications_gift_media_idx" ON "notifications" ("gift_media_asset_id");

CREATE TYPE "gift_bulk_outcome" AS ENUM ('pending', 'granted', 'already_owned', 'skipped');
CREATE TABLE "gift_bulk_operations" (
    "id" UUID PRIMARY KEY,
    "actor_user_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "gift_id" UUID NOT NULL REFERENCES "gift_designs"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "fingerprint" CHAR(64) NOT NULL,
    "reason" VARCHAR(300),
    "notification_title" VARCHAR(160),
    "notification_body" VARCHAR(500),
    "eligible_count" INTEGER NOT NULL CHECK ("eligible_count" >= 0),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE "gift_bulk_targets" (
    "operation_id" UUID NOT NULL REFERENCES "gift_bulk_operations"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "user_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "outcome" "gift_bulk_outcome" NOT NULL DEFAULT 'pending',
    "grant_id" UUID REFERENCES "gift_grants"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    PRIMARY KEY ("operation_id", "user_id"),
    CONSTRAINT "gift_bulk_targets_grant_outcome_check" CHECK (("outcome" = 'granted') = ("grant_id" IS NOT NULL))
);
CREATE UNIQUE INDEX "gift_bulk_targets_grant_id_key" ON "gift_bulk_targets" ("grant_id");
CREATE INDEX "gift_bulk_targets_outcome_idx" ON "gift_bulk_targets" ("operation_id", "outcome", "user_id");

CREATE TABLE "starter_gift_receipts" (
    "user_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "gift_id" UUID NOT NULL REFERENCES "gift_designs"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "grant_id" UUID NOT NULL REFERENCES "gift_grants"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    PRIMARY KEY ("user_id", "gift_id")
);
CREATE UNIQUE INDEX "starter_gift_receipts_grant_id_key" ON "starter_gift_receipts" ("grant_id");

COMMIT;
