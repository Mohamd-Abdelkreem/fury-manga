import type { NextFunction, Request, Response } from "express";

import { UserStatus, type DatabaseClient } from "@fury/database";

import { UnauthorizedException } from "../core/errors/unauthorized.error.js";
import {
  mapSafeUser,
  SAFE_USER_SELECT,
} from "../modules/users/users.mapper.js";
import { verifyAccessToken } from "../infrastructure/security/jwt-tokens.js";

type UserLookupClient = Pick<DatabaseClient, "user">;

const accessTokens = new WeakMap<
  Request,
  ReturnType<typeof verifyAccessToken>
>();

export const readRequestAccessToken = (request: Request) => {
  const cached = accessTokens.get(request);
  if (cached !== undefined) return cached;

  const [scheme, token] = request.headers.authorization?.split(" ") ?? [];
  if (scheme !== "Bearer" || token === undefined || token.length === 0)
    return undefined;

  const verified = verifyAccessToken(token);
  accessTokens.set(request, verified);
  return verified;
};

export const createAuthenticationMiddleware =
  (database: UserLookupClient) =>
  async (
    request: Request,
    _response: Response,
    next: NextFunction,
  ): Promise<void> => {
    const verified = readRequestAccessToken(request);
    if (verified === undefined) {
      throw new UnauthorizedException(
        "Authentication required. Provide a valid bearer token.",
      );
    }

    if (!verified.valid) {
      throw new UnauthorizedException(verified.error);
    }

    const user = await database.user.findUnique({
      where: { id: verified.payload.userId },
      select: { ...SAFE_USER_SELECT, statusVersion: true },
    });
    if (
      user === null ||
      user.status !== UserStatus.ACTIVE ||
      user.statusVersion !== verified.payload.statusVersion ||
      user.emailVerifiedAt === null
    ) {
      throw new UnauthorizedException(
        "The account is unavailable. Sign in again.",
      );
    }

    request.user = mapSafeUser(user);
    next();
  };
