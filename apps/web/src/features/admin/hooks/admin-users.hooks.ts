"use client";

import type { AdminUserQuery } from "@fury/contracts";
import { adminUsersApi } from "../api/admin-users.api";
import { useAdminQuery, useAdminSearchIdentity } from "./admin-session.hooks";

export function useAdminUsers(filters: AdminUserQuery) {
  const { search, ...criteria } = filters;
  const searchId = useAdminSearchIdentity(search);
  return useAdminQuery(["users", "list", criteria, searchId], (signal) =>
    adminUsersApi.list(filters, signal),
  );
}

export function useAdminUser(id: string | undefined) {
  return useAdminQuery(
    ["users", "detail", id],
    (signal) => adminUsersApi.detail(id ?? "", signal),
    id !== undefined,
  );
}
