import type { SupportListQuery } from "@fury/contracts";
import { SupportStatus, type Prisma } from "@fury/database";

import type { PaginationQuery } from "../../core/pagination/index.js";

const summarySelection = {
  id: true,
  kind: true,
  userId: true,
  name: true,
  email: true,
  subject: true,
  issueType: true,
  message: true,
  status: true,
  version: true,
  createdAt: true,
} satisfies Prisma.SupportSubmissionSelect;
export const supportDetailSelection = {
  ...summarySelection,
  affectedUrl: true,
  internalNote: true,
  updatedAt: true,
  archivedFrom: true,
} satisfies Prisma.SupportSubmissionSelect;

export type SupportSummaryRow = Prisma.SupportSubmissionGetPayload<{
  select: typeof summarySelection;
}>;
export type SupportDetailRow = Prisma.SupportSubmissionGetPayload<{
  select: typeof supportDetailSelection;
}>;

const nextDay = (date: string) => new Date(Date.parse(date) + 86_400_000);

export const readSupportPage = async (
  transaction: Prisma.TransactionClient,
  query: SupportListQuery,
  pagination: PaginationQuery,
) => {
  const search = query.search?.replace(/[\\%_]/gu, "\\$&");
  const match = search
    ? { contains: search, mode: "insensitive" as const }
    : undefined;
  const where: Prisma.SupportSubmissionWhereInput = {
    ...(match
      ? {
          OR: [
            { name: match },
            { email: match },
            { subject: match },
            { message: match },
            { affectedUrl: match },
          ],
        }
      : {}),
    ...(query.kind ? { kind: query.kind } : {}),
    ...(query.issueType ? { issueType: query.issueType } : {}),
    ...(query.status ? { status: query.status } : {}),
    ...(query.sender === "visitor" ? { userId: null } : {}),
    ...(query.sender === "registered" ? { userId: { not: null } } : {}),
    createdAt: {
      ...(query.from ? { gte: new Date(query.from) } : {}),
      ...(query.through ? { lt: nextDay(query.through) } : {}),
    },
  };
  const items = await transaction.supportSubmission.findMany({
    where,
    select: summarySelection,
    skip: pagination.skip,
    take: pagination.take,
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
  });
  const total = await transaction.supportSubmission.count({ where });
  const statuses = await transaction.supportSubmission.groupBy({
    by: ["status"],
    _count: { _all: true },
  });
  const counts = { unread: 0, open: 0, resolved: 0, archived: 0 };
  for (const item of statuses) counts[item.status] = item._count._all;
  return { items, total, counts };
};

export const readSupportDetail = (
  transaction: Prisma.TransactionClient,
  id: string,
) =>
  transaction.supportSubmission.findUnique({
    where: { id },
    select: supportDetailSelection,
  });

export const readSupportNeighbors = async (
  transaction: Prisma.TransactionClient,
  { id, createdAt }: Pick<SupportDetailRow, "id" | "createdAt">,
) => {
  const select = { id: true, subject: true };
  const previous = await transaction.supportSubmission.findFirst({
    where: {
      OR: [{ createdAt: { gt: createdAt } }, { createdAt, id: { lt: id } }],
    },
    orderBy: [{ createdAt: "asc" }, { id: "desc" }],
    select,
  });
  const next = await transaction.supportSubmission.findFirst({
    where: {
      OR: [{ createdAt: { lt: createdAt } }, { createdAt, id: { gt: id } }],
    },
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    select,
  });
  return { previous, next };
};

export const countUnreadSupport = (transaction: Prisma.TransactionClient) =>
  transaction.supportSubmission.count({
    where: { status: SupportStatus.unread },
  });
