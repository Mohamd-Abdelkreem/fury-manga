"use client";

import type {
  AdvertisingSettings,
  UpdateAdvertisingSettingsInput,
} from "@fury/contracts";
import { useQueryClient } from "@tanstack/react-query";
import { ContractRequestError } from "@/services/api/contract-request";
import { adminAdsApi } from "../api/admin-ads.api";
import {
  useAdminCommand,
  useAdminQuery,
  useAdminSession,
} from "./admin-session.hooks";

export function useAdminAdActions() {
  const query = useAdminQuery(["ads"], adminAdsApi.read);
  const command = useAdminCommand<AdvertisingSettings>();
  const { scope } = useAdminSession();
  const client = useQueryClient();
  const queryKey = ["admin-live", scope, "ads"] as const;

  async function saveSettings(input: UpdateAdvertisingSettingsInput) {
    try {
      const saved = await command.run(async () => {
        const confirmed = await adminAdsApi.update(input);
        await client.cancelQueries({ queryKey, exact: true });
        return confirmed;
      });
      client.setQueryData<AdvertisingSettings>(queryKey, (current) =>
        current !== undefined && current.version > saved.version
          ? current
          : saved,
      );
      return "saved";
    } catch (error) {
      void query.refetch();
      return error instanceof ContractRequestError &&
        error.code === "VERSION_CONFLICT"
        ? "stale"
        : "failed";
    }
  }

  return { query, pending: command.pending, saveSettings };
}
