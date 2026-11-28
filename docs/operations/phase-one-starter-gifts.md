# Phase 1 starter inventory

The operator command reads `DATABASE_URL` and `MEDIA_STORAGE_ROOT` from the API configuration. Set both explicitly for the approved target. Record its database name and host separately from its password or full connection string.

Before running a write against the intended development database, obtain the owner's explicit approval for that target. Verify the existing migration names, checksums and legacy catalog using the [forward-only reconciliation procedure](../../REMAINING-PLAN.md#development-database-finding). Create and verify a restorable backup. Rehearse the same forward deployment on a disposable restore and compare the prior ledger and representative records.

On the approved target, apply the reviewed migrations with `pnpm db:migrate:deploy`. Verify that a second deploy reports zero pending migrations. The historic gift migration remains in the ledger with its original checksum.

Look up the active, verified owner by the approved email, then record the immutable user ID. Use that ID for the following commands.

```bash
pnpm --filter @fury/api gifts:starter import "$FURY_STARTER_OWNER_ID"
pnpm --filter @fury/api gifts:starter provision "$FURY_STARTER_OWNER_ID"
pnpm --filter @fury/api gifts:starter verify "$FURY_STARTER_OWNER_ID"
```

Import accepts an active verified admin and reads the eight artwork masters in the checkout. Provision checks the designated owner and the supplied ID in the same transaction. It reuses existing starter receipts, including receipts linked to revoked grants.

Verify prints the owner ID, eight keys, gift kinds, immutable grant IDs, revocation timestamps, and readable thumbnail sizes. Inspect the eight rows for four avatar frames and four comment decorations. Record existing revocations exactly. Keep disposable rehearsal results and intended development delivery as separate evidence.
