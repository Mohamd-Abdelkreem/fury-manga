import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { authSessionDataSchema, successEnvelopeSchema } from "@fury/contracts";
import { createDatabaseClient, type Prisma } from "@fury/database";
import pino from "pino";
import request from "supertest";

import { createApp } from "../app.js";
import { createMediaConfig } from "../core/config/media.config.js";
import { generateHash } from "../infrastructure/security/index.js";
import {
  closeTestServers,
  listenOnTestLoopback,
} from "./http-server.test-helper.js";

export const api = "/api/v1";
const password = "admin-backend-test-password";
export const resetAdminDatabase = (
  database: ReturnType<typeof createDatabaseClient>,
) => database.$executeRaw`TRUNCATE users, works, categories CASCADE`;

export const startAdminBackend = async (currentTime?: () => Date) => {
  const url = process.env["DATABASE_URL"];
  if (url === undefined)
    throw new Error("Disposable integration database required.");
  const database = createDatabaseClient(url);
  const root = await mkdtemp(join(tmpdir(), "fury-admin-backend-"));
  const logs: string[] = [];
  await resetAdminDatabase(database);
  const server = await listenOnTestLoopback(
    createApp({
      database,
      mediaConfig: createMediaConfig(root),
      logger: pino({ level: "info" }, { write: (line) => logs.push(line) }),
      ...(currentTime ? { currentTime } : {}),
    }),
  );
  const http = request(server);
  const passwordHash = await generateHash(password);
  const createAccount = (
    overrides: Partial<Prisma.UserUncheckedCreateInput> = {},
  ) =>
    database.user.create({
      data: {
        email: `admin-proof-${randomUUID()}@example.test`,
        fullName: "Admin backend proof",
        passwordHash,
        status: "ACTIVE",
        emailVerifiedAt: new Date(),
        ...overrides,
      },
    });
  const login = (email: string) =>
    http.post(`${api}/auth/login`).send({ email, password, rememberMe: false });
  const session = async (email: string) => {
    const res = await login(email).expect(200);
    const { tokens } = authSessionDataSchema.parse(
      successEnvelopeSchema.parse(res.body).data,
    );
    const rawCookies: unknown = res.headers["set-cookie"];
    if (!Array.isArray(rawCookies))
      throw new Error("Login did not send cookies.");
    const cookies = rawCookies.map(
      (value) => String(value).split(";")[0] ?? "",
    );
    const csrf = cookies
      .find((value) => value.startsWith("csrfToken="))
      ?.slice("csrfToken=".length);
    if (csrf === undefined) throw new Error("Login did not send CSRF cookie.");
    return {
      accessToken: tokens.accessToken,
      authorize: (test: request.Test) =>
        test.set("Authorization", `Bearer ${tokens.accessToken}`),
      write: (test: request.Test) =>
        test
          .set("Authorization", `Bearer ${tokens.accessToken}`)
          .set("Cookie", cookies)
          .set("x-csrf-token", csrf),
      refresh: () =>
        http
          .post(`${api}/auth/refresh`)
          .set("Cookie", cookies)
          .set("x-csrf-token", csrf),
    };
  };
  const close = async () => {
    try {
      await closeTestServers([server]);
      await resetAdminDatabase(database);
    } finally {
      await database.$disconnect();
      await rm(root, { recursive: true, force: true });
    }
  };
  return {
    database,
    http,
    server,
    root,
    createAccount,
    login,
    session,
    close,
    logs,
  };
};

export const contactFields = {
  name: "Guest Reader",
  email: "guest+fury@example.test",
  subject: "A question about Fury",
  message: "Please help with a question about this excellent story.",
};

export const issueFields = {
  type: "broken-image",
  url: "/story/proof/chapter/1",
  description: "The opening chapter image does not render in my browser.",
};
