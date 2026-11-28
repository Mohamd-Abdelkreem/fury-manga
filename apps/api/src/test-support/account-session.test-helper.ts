import type { DatabaseClient } from "@fury/database";

import { EmailService } from "../infrastructure/email/email.service.js";
import {
  generateHash,
  verifyAccessToken,
} from "../infrastructure/security/index.js";
import { AuthService } from "../modules/auth/auth.service.js";

const password = "disposable-appearance-test-password";
export const accountFixtureCredentials = async () => ({
  passwordHash: await generateHash(password),
});

export const signInForAccountTest = async (
  database: DatabaseClient,
  accountId: string,
): Promise<string> => {
  const { email } = await database.user.findUniqueOrThrow({
    where: { id: accountId },
    select: { email: true },
  });
  const emailService = new EmailService({
    provider: "smtp",
    send: () => Promise.reject(new Error("Fixture login must not send email.")),
  });
  const { tokens } = await new AuthService(database, emailService).login({
    email,
    password,
    rememberMe: false,
  });
  const session = verifyAccessToken(tokens.accessToken);
  if (!session.valid)
    throw new Error("Fixture sign-in produced an invalid session.");
  return session.payload.userId;
};
