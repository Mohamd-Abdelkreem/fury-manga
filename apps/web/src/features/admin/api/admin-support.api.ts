import {
  supportDetailResponseSchema,
  supportListResponseSchema,
  type SupportListQuery,
  type SupportNoteInput,
  type SupportStatusInput,
} from "@fury/contracts";
import { contractRequest } from "@/services/api/contract-request";

const inbox = "/admin/support";

export const adminSupportApi = {
  list(params: SupportListQuery, signal: AbortSignal) {
    return contractRequest(
      { method: "GET", url: inbox, params, signal },
      supportListResponseSchema,
    );
  },
  detail(id: string, signal?: AbortSignal) {
    return contractRequest(
      {
        method: "GET",
        url: `${inbox}/${id}`,
        ...(signal === undefined ? {} : { signal }),
      },
      supportDetailResponseSchema,
    );
  },
  status(id: string, data: SupportStatusInput) {
    return contractRequest(
      { method: "PATCH", url: `${inbox}/${id}/status`, data },
      supportDetailResponseSchema,
    );
  },
  note(id: string, data: SupportNoteInput) {
    return contractRequest(
      { method: "PATCH", url: `${inbox}/${id}/note`, data },
      supportDetailResponseSchema,
    );
  },
};
