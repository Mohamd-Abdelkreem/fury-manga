import { supportDetailSchema, supportSummarySchema } from "@fury/contracts";
import { SupportKind } from "@fury/database";

import type { SupportDetailRow, SupportSummaryRow } from "./support.queries.js";

const supportFields = (row: SupportSummaryRow) => ({
  id: row.id,
  kind: row.kind,
  email: row.email,
  sender: row.userId === null ? "visitor" : "registered",
  status: row.status,
  version: row.version,
  createdAt: row.createdAt.toISOString(),
  message: row.message,
  ...(row.kind === SupportKind.contact
    ? { name: row.name, subject: row.subject }
    : { issueType: row.issueType }),
});

export const mapSupportSummary = (row: SupportSummaryRow) =>
  supportSummarySchema.parse(supportFields(row));

export const mapSupportDetail = (row: SupportDetailRow) =>
  supportDetailSchema.parse({
    ...supportFields(row),
    ...(row.kind === SupportKind.issue ? { affectedUrl: row.affectedUrl } : {}),
    userId: row.userId,
    internalNote: row.internalNote,
    archivedFrom: row.archivedFrom,
    updatedAt: row.updatedAt.toISOString(),
    replyMailto:
      row.email === null
        ? null
        : `mailto:${encodeURIComponent(row.email).replace("%40", "@")}${
            row.subject === null
              ? ""
              : `?subject=${encodeURIComponent(`Re: ${row.subject.replace(/[\p{Cc}]/gu, " ")}`)}`
          }`,
  });
