BEGIN;

CREATE TABLE "gift_grant_commands" (
    "id" UUID NOT NULL,
    "actor_user_id" UUID NOT NULL,
    "gift_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    -- A null grant records a terminal ineligibility decision for this command.
    "grant_id" UUID,
    CONSTRAINT "gift_grant_commands_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "gift_grant_commands_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "gift_grant_commands_grant_id_fkey" FOREIGN KEY ("grant_id") REFERENCES "gift_grants"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "gift_grant_commands_actor_user_id_idx" ON "gift_grant_commands"("actor_user_id");
CREATE INDEX "gift_grant_commands_grant_id_idx" ON "gift_grant_commands"("grant_id");

COMMIT;
