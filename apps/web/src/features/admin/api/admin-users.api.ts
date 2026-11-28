import {
  adminUserDetailResponseSchema,
  adminUserListResponseSchema,
  adminUserNoteResponseSchema,
  adminUserStatusResponseSchema,
  type AdminUserNoteInput,
  type AdminUserQuery,
  type AdminUserStatusInput,
} from "@fury/contracts";
import { contractRequest } from "@/services/api/contract-request";

const users = "/admin/users";

export const adminUsersApi = {
  list(params: AdminUserQuery, signal: AbortSignal) {
    return contractRequest(
      { method: "GET", url: users, params, signal },
      adminUserListResponseSchema,
    );
  },
  detail(id: string, signal?: AbortSignal) {
    return contractRequest(
      {
        method: "GET",
        url: `${users}/${id}`,
        ...(signal === undefined ? {} : { signal }),
      },
      adminUserDetailResponseSchema,
    );
  },
  status(id: string, data: AdminUserStatusInput) {
    return contractRequest(
      { method: "PATCH", url: `${users}/${id}/status`, data },
      adminUserStatusResponseSchema,
    );
  },
  note(id: string, data: AdminUserNoteInput) {
    return contractRequest(
      { method: "POST", url: `${users}/${id}/notes`, data },
      adminUserNoteResponseSchema,
    );
  },
};
