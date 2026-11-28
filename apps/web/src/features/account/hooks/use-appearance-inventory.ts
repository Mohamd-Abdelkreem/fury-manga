"use client";

import type { GiftType } from "@fury/contracts";
import { useEffect } from "react";

import { useRenditionVisibility } from "@/features/media/hooks/use-rendition-visibility";

import { useOwnedAppearance } from "./appearance.hooks";

export const useAppearanceInventory = (
  kind: GiftType,
  selected: string | null,
  enabled = true,
  observeTail = false,
) => {
  const list = useOwnedAppearance(kind, enabled);
  const tail = useRenditionVisibility<HTMLLabelElement>();
  const items = list.data?.pages.flatMap(({ items }) => items) ?? [];
  const needsSelection =
    selected !== null && !items.some(({ id }) => id === selected);
  const { fetchNextPage, hasNextPage, isFetching, isFetchNextPageError } = list;
  const requested =
    enabled && (needsSelection || (observeTail && tail.visible));
  useEffect(() => {
    if (requested && hasNextPage && !isFetching && !isFetchNextPageError)
      void fetchNextPage();
  }, [requested, fetchNextPage, hasNextPage, isFetching, isFetchNextPageError]);
  return { ...list, items, tailRef: tail.ref };
};
