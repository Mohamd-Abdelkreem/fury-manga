import { randomUUID } from "node:crypto";

import { UserRole } from "@fury/database";
import express from "express";
import request from "supertest";
import { expect, it } from "vitest";

import { rateLimitConfig } from "../core/config/rate-limit.config.js";
import { generateTokenPair } from "../infrastructure/security/jwt-tokens.js";
import { createApiRateLimitMiddleware } from "./rate-limit.middleware.js";

const accessToken = (role: UserRole, userId = randomUUID()) =>
  generateTokenPair({
    role,
    userId,
    tokenId: randomUUID(),
    email: "reader@example.test",
    rememberMe: false,
    absoluteExpiresAt: new Date(Date.now() + 60_000),
  }).accessToken;

it("gives each signed-in account its role's quota and keeps using that account's bucket after a token refresh", async () => {
  const app = express();
  app.use(createApiRateLimitMiddleware());
  app.get("/works", (_request, response) => {
    response.sendStatus(204);
  });

  const readerId = randomUUID();
  const first = await request(app)
    .get("/works")
    .set("Authorization", `Bearer ${accessToken(UserRole.USER, readerId)}`)
    .set("X-User-Role", UserRole.ADMIN)
    .expect(204);
  const admin = await request(app)
    .get("/works")
    .set("Authorization", `Bearer ${accessToken(UserRole.ADMIN)}`)
    .expect(204);
  const refreshed = await request(app)
    .get("/works")
    .set("Authorization", `Bearer ${accessToken(UserRole.USER, readerId)}`)
    .expect(204);

  expect(first.headers["ratelimit-policy"]).toContain(
    `q=${String(rateLimitConfig.userMaxRequests)};`,
  );
  expect(admin.headers["ratelimit-policy"]).toContain(
    `q=${String(rateLimitConfig.adminMaxRequests)};`,
  );
  expect(admin.headers["ratelimit"]).toContain(
    `r=${String(rateLimitConfig.adminMaxRequests - 1)};`,
  );
  expect(refreshed.headers["ratelimit"]).toContain(
    `r=${String(rateLimitConfig.userMaxRequests - 2)};`,
  );
});

it("counts an invalid bearer token against the same quota as other anonymous requests from the IP", async () => {
  const app = express();
  app.use(createApiRateLimitMiddleware());
  app.get("/works", (_request, response) => {
    response.sendStatus(204);
  });

  await request(app).get("/works").expect(204);
  const invalid = await request(app)
    .get("/works")
    .set("Authorization", "Bearer invalid-access-token")
    .expect(204);

  expect(invalid.headers["ratelimit-policy"]).toContain(
    `q=${String(rateLimitConfig.maxRequests)};`,
  );
  expect(invalid.headers["ratelimit"]).toContain(
    `r=${String(rateLimitConfig.maxRequests - 2)};`,
  );
});
