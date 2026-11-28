"use client";

import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import type { GiftType } from "@fury/contracts";

import {
  personalScopeKey,
  usePersonalScope,
  type PersonalScope,
} from "@/features/auth/hooks/use-personal-scope";

import { appearanceApi } from "../api/appearance.api";

export const appearanceKey = (scope: PersonalScope | null) =>
  ["account-appearance", personalScopeKey(scope)] as const;
export const ownedAppearanceKey = (scope: PersonalScope | null) =>
  [...appearanceKey(scope), "owned"] as const;

export const useAccountAppearance = () => {
  const scope = usePersonalScope();
  return useQuery({
    queryKey: appearanceKey(scope),
    queryFn: ({ signal }) => appearanceApi.read(signal),
    enabled: scope !== null,
    staleTime: 15_000,
    retry: false,
  });
};

export const useOwnedAppearance = (kind: GiftType, enabled = true) => {
  const scope = usePersonalScope();
  return useInfiniteQuery({
    queryKey: [...ownedAppearanceKey(scope), kind],
    queryFn: ({ pageParam, signal }) =>
      appearanceApi.owned(kind, pageParam, signal),
    enabled: scope !== null && enabled,
    initialPageParam: 1,
    getNextPageParam: ({ pagination }) =>
      pagination.hasNextPage ? pagination.page + 1 : undefined,
    staleTime: 15_000,
    retry: false,
  });
};
