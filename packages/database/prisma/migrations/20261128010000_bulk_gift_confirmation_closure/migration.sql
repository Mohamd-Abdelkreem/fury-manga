BEGIN;

ALTER TABLE "gift_bulk_operations" ADD COLUMN "confirmation_id" UUID;
UPDATE "gift_bulk_operations" SET "confirmation_id" = "id";

-- Started and closed confirmations compete for the same actor-scoped key.
ALTER TABLE "gift_bulk_operations"
    ALTER COLUMN "confirmation_id" SET NOT NULL,
    ALTER COLUMN "gift_id" DROP NOT NULL,
    ALTER COLUMN "fingerprint" DROP NOT NULL,
    ADD CONSTRAINT "gift_bulk_operations_confirmation_shape_check" CHECK (
        ("gift_id" IS NOT NULL AND "fingerprint" IS NOT NULL AND "id" = "confirmation_id")
        OR (
            "gift_id" IS NULL AND "fingerprint" IS NULL AND "eligible_count" = 0
            AND "reason" IS NULL AND "notification_title" IS NULL AND "notification_body" IS NULL
        )
    );

CREATE UNIQUE INDEX "gift_bulk_operations_actor_confirmation_key"
    ON "gift_bulk_operations" ("actor_user_id", "confirmation_id");

COMMIT;
