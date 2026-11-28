import { UserStatus, type Prisma } from "@fury/database";

import { ForbiddenException } from "../../core/errors/forbidden.error.js";
import { UnauthorizedException } from "../../core/errors/unauthorized.error.js";

export const assertActiveAccount = async (
  database: Pick<Prisma.TransactionClient, "user">,
  actorId: string,
): Promise<void> => {
  const account = await database.user.findUnique({
    where: { id: actorId },
    select: { status: true, emailVerifiedAt: true },
  });
  if (account === null)
    throw new UnauthorizedException(
      "جلسة الحساب غير متاحة. سجّل الدخول مجددًا.",
    );
  if (account.status !== UserStatus.ACTIVE || account.emailVerifiedAt === null)
    throw new ForbiddenException(
      "هذه العملية تتطلب حسابًا نشطًا وبريدًا إلكترونيًا مؤكّدًا.",
    );
};
