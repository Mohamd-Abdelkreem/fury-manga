BEGIN;

-- Historical notices predate every cutoff issued against this schema.
ALTER TABLE "notifications"
  ADD COLUMN "delivery_xid" xid8 NOT NULL DEFAULT pg_current_xact_id();

COMMIT;
