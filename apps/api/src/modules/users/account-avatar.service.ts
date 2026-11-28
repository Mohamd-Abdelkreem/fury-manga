import {
  setAccountAvatarInputSchema,
  type AccountAvatar,
  type SetAccountAvatarInput,
} from "@fury/contracts";
import { Prisma, type DatabaseClient } from "@fury/database";

import { lockMediaAsset } from "../../infrastructure/media/media-asset.queries.js";
import { assertActiveAccount } from "./account-authority.js";
import {
  AccountAvatarUnavailableException,
  AccountAvatarVersionConflictException,
} from "./account-avatar.errors.js";
import {
  accountAvatarSelection,
  findAcceptedAvatar,
  resolveAccountAvatar,
} from "./account-avatar.queries.js";

export class AccountAvatarService {
  constructor(private readonly database: DatabaseClient) {}

  async read(actorId: string): Promise<AccountAvatar> {
    return this.database.$transaction(
      async (transaction) => {
        await assertActiveAccount(transaction, actorId);
        const account = await transaction.user.findUniqueOrThrow({
          where: { id: actorId },
          select: accountAvatarSelection,
        });
        return resolveAccountAvatar(actorId, account);
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
  }

  async set(
    actorId: string,
    input: SetAccountAvatarInput,
  ): Promise<AccountAvatar> {
    const { assetId, expectedVersion } =
      setAccountAvatarInputSchema.parse(input);
    return this.database.$transaction(
      async (transaction) => {
        await transaction.$queryRaw`SELECT id FROM users WHERE id = ${actorId}::uuid FOR NO KEY UPDATE`;
        await assertActiveAccount(transaction, actorId);
        const binding = await transaction.accountAvatarBinding.findUnique({
          where: { userId: actorId },
          select: { assetId: true, version: true },
        });
        const version = binding?.version ?? 0;
        if (version !== expectedVersion)
          throw new AccountAvatarVersionConflictException();

        if (assetId !== null) {
          await lockMediaAsset(transaction, assetId);
          if (!(await findAcceptedAvatar(transaction, actorId, assetId)))
            throw new AccountAvatarUnavailableException();
        }

        if ((binding?.assetId ?? null) === assetId) return { assetId, version };

        const saved = await transaction.accountAvatarBinding.upsert({
          where: { userId: actorId },
          create: { userId: actorId, assetId, version: 1 },
          update: { assetId, version: { increment: 1 } },
          select: { version: true },
        });
        return { assetId, version: saved.version };
      },
      // Read candidate state after any removal holding the asset lock commits.
      { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
    );
  }
}
