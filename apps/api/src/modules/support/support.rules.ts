import type { SupportStatusInput } from "@fury/contracts";
import { SupportStatus } from "@fury/database";

import { SupportStatusException } from "./support.errors.js";
import type { SupportDetailRow } from "./support.queries.js";

export const supportStatusChange = (
  current: Pick<SupportDetailRow, "status" | "archivedFrom">,
  action: SupportStatusInput["action"],
): Pick<SupportDetailRow, "status" | "archivedFrom"> => {
  switch (action) {
    case "read":
      return current.status === SupportStatus.unread
        ? { status: SupportStatus.open, archivedFrom: null }
        : current;
    case "mark_unread":
    case "reopen":
      if (current.status === SupportStatus.archived)
        throw new SupportStatusException();
      return {
        status:
          action === "mark_unread" ? SupportStatus.unread : SupportStatus.open,
        archivedFrom: null,
      };
    case "resolve":
      if (current.status === SupportStatus.archived)
        throw new SupportStatusException();
      return { status: SupportStatus.resolved, archivedFrom: null };
    case "archive":
      return current.status === SupportStatus.archived
        ? current
        : { status: SupportStatus.archived, archivedFrom: current.status };
    case "restore":
      if (
        current.status !== SupportStatus.archived ||
        current.archivedFrom === null
      )
        throw new SupportStatusException();
      return { status: current.archivedFrom, archivedFrom: null };
  }
};
