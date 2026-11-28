"use client";

import type { SupportListQuery } from "@fury/contracts";
import { adminSupportApi } from "../api/admin-support.api";
import { useAdminQuery, useAdminSearchIdentity } from "./admin-session.hooks";

export const supportDetailKey = (id: string) =>
  ["support", "detail", id] as const;

export function useAdminInbox(filters: SupportListQuery) {
  const { search, ...criteria } = filters;
  const searchId = useAdminSearchIdentity(search);
  return useAdminQuery(["support", "list", criteria, searchId], (signal) =>
    adminSupportApi.list(filters, signal),
  );
}

export function useAdminSupportItem(id: string) {
  return useAdminQuery(supportDetailKey(id), (signal) =>
    adminSupportApi.detail(id, signal),
  );
}
