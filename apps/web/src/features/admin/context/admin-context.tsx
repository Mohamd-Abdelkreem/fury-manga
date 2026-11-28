"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import {
  INITIAL_ADMIN_AD_PLACEMENTS,
  INITIAL_ADMIN_GLOBAL_ADS,
} from "../data/adminFixtures";
import { useAdminAdActions } from "../hooks/use-admin-ad-actions";
import type { AdminAdPlacement } from "../types/admin.types";

type AdminPreviewContext = ReturnType<typeof useAdminAdActions> & {
  adPlacements: AdminAdPlacement[];
  globalAdsEnabled: boolean;
};

const AdminContext = createContext<AdminPreviewContext | null>(null);

export function AdminDataProvider({ children }: { children: ReactNode }) {
  const [adPlacements, setAdPlacements] = useState(INITIAL_ADMIN_AD_PLACEMENTS);
  const [globalAdsEnabled, setGlobalAdsEnabled] = useState(
    INITIAL_ADMIN_GLOBAL_ADS,
  );
  const actions = useAdminAdActions({
    adPlacements,
    setAdPlacements,
    globalAdsEnabled,
    setGlobalAdsEnabled,
  });
  return (
    <AdminContext.Provider
      value={{ adPlacements, globalAdsEnabled, ...actions }}
    >
      {children}
    </AdminContext.Provider>
  );
}

export function useAdminData() {
  const context = useContext(AdminContext);
  if (context === null) throw new Error("Missing AdminDataProvider.");
  return context;
}
