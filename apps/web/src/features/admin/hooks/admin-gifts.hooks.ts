"use client";

import { useInfiniteQuery } from "@tanstack/react-query";
import { getAuthGeneration } from "@/features/auth/hooks/auth.session-generation";
import { useEffect, useRef, useState } from "react";
import type {
  AppearanceRenditionPurpose,
  CreateGiftDesignCommand,
  EditGiftDesignInput,
  GiftDesignDto,
  GiftDesignListQuery,
  GiftGrantHistoryQuery,
} from "@fury/contracts";

import {
  ContractRequestError,
  hasUncertainOutcome,
} from "@/services/api/contract-request";
import { adminGiftsApi } from "../api/admin-gifts.api";
import {
  useAdminCommand,
  useAdminQuery,
  useAdminSearchIdentity,
  useAdminSession,
} from "./admin-session.hooks";

export function useGiftCatalog(filters: GiftDesignListQuery) {
  return useAdminQuery(["gifts", filters], (signal) =>
    adminGiftsApi.list(filters, signal),
  );
}

export function usePagedGiftCatalog(
  filters: Omit<GiftDesignListQuery, "page">,
) {
  const { scope, revision } = useAdminSession();
  const { search, ...criteria } = filters;
  const searchId = useAdminSearchIdentity(search);
  return useInfiniteQuery({
    queryKey: ["admin-live", scope, "gifts", "catalog", criteria, searchId],
    enabled: scope !== null,
    initialPageParam: 1,
    getNextPageParam: ({
      pagination,
    }: Awaited<ReturnType<typeof adminGiftsApi.list>>) =>
      pagination.hasNextPage ? pagination.page + 1 : undefined,
    queryFn: async ({ pageParam, signal }) => {
      if (revision !== getAuthGeneration().revision)
        throw new ContractRequestError("ACCESS_FENCED", 403);
      const data = await adminGiftsApi.list(
        { ...filters, page: pageParam },
        signal,
      );
      if (revision !== getAuthGeneration().revision)
        throw new ContractRequestError("ACCESS_FENCED", 403);
      return data;
    },
  });
}

export function useGiftDesign(id: string | undefined) {
  return useAdminQuery(
    ["gifts", "detail", id],
    (signal) => adminGiftsApi.detail(id ?? "", signal),
    id !== undefined,
  );
}

export function useGiftHistory(filters: GiftGrantHistoryQuery, enabled = true) {
  return useAdminQuery(
    ["gift-history", filters],
    (signal) => adminGiftsApi.history(filters, signal),
    enabled,
  );
}

export function useGiftRendition(
  gift: GiftDesignDto | undefined,
  purpose: AppearanceRenditionPurpose,
) {
  const query = useAdminQuery(
    ["gift-rendition", gift?.id, gift?.version, purpose],
    (signal) => {
      if (gift === undefined) throw new Error("Missing gift.");
      return adminGiftsApi.rendition(gift, purpose, signal);
    },
    gift?.thumbnail !== undefined,
    { retry: false, gcTime: 0 },
  );
  const blob = query.isError ? undefined : query.data;
  const [image, setImage] = useState<{ blob: Blob; url: string }>();
  useEffect(() => {
    if (blob === undefined) return;
    let current = true;
    let url: string | undefined;
    queueMicrotask(() => {
      if (!current) return;
      url = URL.createObjectURL(blob);
      setImage({ blob, url });
    });
    return () => {
      current = false;
      if (url !== undefined) URL.revokeObjectURL(url);
    };
  }, [blob]);

  return {
    url: image?.blob === blob ? image?.url : undefined,
    unavailable: query.isError,
  };
}

export function useSaveGift() {
  const command = useAdminCommand<GiftDesignDto>();
  const attempt = useRef<
    | { create: CreateGiftDesignCommand }
    | { id: string; edit: EditGiftDesignInput }
    | undefined
  >(undefined);
  const [uncertain, setUncertain] = useState(false);

  async function save(next: NonNullable<typeof attempt.current>) {
    const intended = attempt.current ?? next;
    attempt.current = intended;
    try {
      const result = await command.run(async () => {
        if ("create" in intended) return adminGiftsApi.create(intended.create);
        const metadata = intended.edit;
        if (uncertain) {
          const current = await adminGiftsApi.detail(intended.id);
          if (current.version !== metadata.expectedVersion) {
            if (
              current.name === metadata.name &&
              current.description === metadata.description &&
              current.type === metadata.type &&
              current.mediaAssetId === metadata.mediaAssetId &&
              (current.tone ?? null) === (metadata.tone ?? null) &&
              (current.accentColor ?? null) ===
                (metadata.accentColor ?? null) &&
              current.status === metadata.targetStatus
            )
              return current;
            throw new ContractRequestError("VERSION_CONFLICT", 409);
          }
        }
        return adminGiftsApi.edit(intended.id, metadata);
      }, ["gifts"]);
      setUncertain(false);
      attempt.current = undefined;
      return result;
    } catch (error) {
      const definitiveConflict =
        error instanceof ContractRequestError &&
        ["VERSION_CONFLICT", "GIFT_COMMAND_CONFLICT"].includes(error.code);
      const unresolved =
        hasUncertainOutcome(error) || (uncertain && !definitiveConflict);
      setUncertain(unresolved);
      if (!unresolved) attempt.current = undefined;
      throw error;
    }
  }
  return { save, pending: command.pending, uncertain };
}

export function useGiftLifecycle() {
  const command = useAdminCommand<GiftDesignDto>();
  return {
    pending: command.pending,
    change: (gift: GiftDesignDto) =>
      command.run(async () => {
        const current = await adminGiftsApi.detail(gift.id);
        const targetStatus = gift.status === "active" ? "disabled" : "active";
        if (current.status === targetStatus) return current;
        return adminGiftsApi.lifecycle(gift.id, {
          targetStatus,
          expectedVersion: gift.version,
        });
      }, ["gifts"]),
  };
}
