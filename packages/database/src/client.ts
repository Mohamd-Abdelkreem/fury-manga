import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient, type Prisma } from "./generated/prisma/client.js";

export type DatabaseClient = PrismaClient;

export const createDatabaseClient = (
  connectionString: string,
  onQuery?: (event: Prisma.QueryEvent) => void,
): DatabaseClient => {
  const adapter = new PrismaPg({ connectionString });

  const client = new PrismaClient({
    adapter,
    log: onQuery === undefined ? [] : [{ emit: "event", level: "query" }],
  });
  if (onQuery !== undefined) client.$on("query", onQuery);
  return client;
};
