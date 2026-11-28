"use client";

import { useCallback, type Dispatch, type SetStateAction } from "react";
import type { AdminAdPlacement } from "../types/admin.types";

interface AdminAdActionState {
  globalAdsEnabled: boolean;
  setGlobalAdsEnabled: Dispatch<SetStateAction<boolean>>;
  adPlacements: AdminAdPlacement[];
  setAdPlacements: Dispatch<SetStateAction<AdminAdPlacement[]>>;
}

export function useAdminAdActions({
  globalAdsEnabled,
  setGlobalAdsEnabled,
  adPlacements,
  setAdPlacements,
}: AdminAdActionState) {
  const toggleGlobalAds = useCallback((): void => {
    const next = !globalAdsEnabled;
    setGlobalAdsEnabled(next);
  }, [globalAdsEnabled, setGlobalAdsEnabled]);

  const updateAdPlacement = useCallback(
    (
      id: string,
      updates: Partial<AdminAdPlacement>,
    ): AdminAdPlacement | undefined => {
      const current = adPlacements.find(
        (placement) => placement.id.toLowerCase() === id.toLowerCase(),
      );
      if (current === undefined) return undefined;

      const updatedPlacement: AdminAdPlacement = {
        ...current,
        ...updates,
        updatedAt: "الآن",
      };
      setAdPlacements((previous) =>
        previous.map((placement) =>
          placement.id.toLowerCase() === id.toLowerCase()
            ? { ...placement, ...updates, updatedAt: "الآن" }
            : placement,
        ),
      );
      return updatedPlacement;
    },
    [adPlacements, setAdPlacements],
  );

  return {
    toggleGlobalAds,
    updateAdPlacement,
  };
}
