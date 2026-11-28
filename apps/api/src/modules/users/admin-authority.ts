import { UserRole, UserStatus, type Prisma } from "@fury/database";

import { ForbiddenException } from "../../core/errors/forbidden.error.js";
import { UnauthorizedException } from "../../core/errors/unauthorized.error.js";

export const readActiveAdministrator = async (
  database: Pick<Prisma.TransactionClient, "user">,
  userId: string,
) => {
  const account = await database.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      fullName: true,
      email: true,
      role: true,
      status: true,
      emailVerifiedAt: true,
    },
  });
  if (account?.status !== UserStatus.ACTIVE || account.emailVerifiedAt === null)
    throw new UnauthorizedException(
      "The account is unavailable. Sign in again.",
    );
  if (account.role !== UserRole.ADMIN)
    throw new ForbiddenException("Administrator access required.");
  return account;
};

export const lockActiveAdministrator = async (
  transaction: Prisma.TransactionClient,
  userId: string,
) => {
  await transaction.$queryRaw`SELECT id FROM users WHERE id = ${userId}::uuid FOR SHARE`;
  return readActiveAdministrator(transaction, userId);
};
