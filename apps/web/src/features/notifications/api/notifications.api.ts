import {
  markNotificationReadResponseSchema,
  notificationListResponseSchema,
  unreadNotificationResponseSchema,
} from "@fury/contracts";

import { contractRequest } from "@/services/api/contract-request";

const root = "/users/me/notifications";
export const notificationApi = {
  list: (page: number, signal: AbortSignal) =>
    contractRequest(
      { method: "GET", url: root, params: { page }, signal },
      notificationListResponseSchema,
    ),
  count: (signal: AbortSignal) =>
    contractRequest(
      { method: "GET", url: `${root}/unread-count`, signal },
      unreadNotificationResponseSchema,
    ),
  markOne: (id: string, signal: AbortSignal) =>
    contractRequest(
      { method: "PUT", url: `${root}/${id}/read`, signal },
      markNotificationReadResponseSchema,
    ),
  markAll: (cutoff: string, signal: AbortSignal) =>
    contractRequest(
      { method: "PUT", url: `${root}/read-all`, data: { cutoff }, signal },
      unreadNotificationResponseSchema,
    ),
};
