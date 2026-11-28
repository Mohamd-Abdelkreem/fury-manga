import {
  supportSubmissionResponseSchema,
  type ContactSubmissionInput,
  type IssueSubmissionInput,
} from "@fury/contracts";

import { contractRequest } from "@/services/api/contract-request";

export const supportApi = {
  contact(data: ContactSubmissionInput) {
    return contractRequest(
      { method: "POST", url: "/support/contact", data },
      supportSubmissionResponseSchema,
    );
  },
  issue(data: IssueSubmissionInput) {
    return contractRequest(
      { method: "POST", url: "/support/issues", data },
      supportSubmissionResponseSchema,
    );
  },
};
