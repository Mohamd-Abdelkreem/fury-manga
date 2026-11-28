import type {
  supportDetailSchema,
  supportSummarySchema,
  SupportStatusInput,
} from "@fury/contracts";
import type { z } from "zod";
import { ISSUE_TYPES } from "@/features/support/data/issueTypes";
import { adminDate } from "./admin-overview";
import type { AdminContactStatus } from "../types/admin.types";

type Summary = z.infer<typeof supportSummarySchema>;
type Detail = z.infer<typeof supportDetailSchema>;

export function presentSupportMessage(record: Summary | Detail) {
  const issue = record.kind === "issue";
  return {
    ...record,
    id: record.id,
    name: issue
      ? (record.email ?? (record.sender === "visitor" ? "زائر" : "عضو مسجل"))
      : record.name,
    subject: issue
      ? (ISSUE_TYPES.find(({ value }) => value === record.issueType)?.label ??
        record.issueType)
      : record.subject,
    category: issue ? record.issueType : undefined,
    email: record.email ?? "",
    senderType: record.sender,
    isRead: record.status !== "unread",
    createdAt: adminDate(record.createdAt),
  };
}

export function supportAction(
  current: AdminContactStatus,
  target: AdminContactStatus,
): SupportStatusInput["action"] {
  switch (target) {
    case "unread":
      return "mark_unread";
    case "open":
      return current === "unread" ? "read" : "reopen";
    case "resolved":
      return "resolve";
    case "archived":
      return "archive";
  }
}
