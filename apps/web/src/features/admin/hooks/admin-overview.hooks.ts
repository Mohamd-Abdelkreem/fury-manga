"use client";

import type { QueryClient } from "@tanstack/react-query";
import { readAdminOverview } from "../api/admin-overview.api";
import { useAdminQuery } from "./admin-session.hooks";

export function useAdminOverview() {
  return useAdminQuery(["overview"], readAdminOverview);
}

export function refreshAdminOverview(client: QueryClient) {
  void client.invalidateQueries({
    predicate: ({ queryKey }) =>
      queryKey[0] === "admin-live" && queryKey[2] === "overview",
  });
}
