"use client";

import { createContext, useContext, useState, type ReactNode } from "react";

type AdminPreviewContext = {
  catalogPreviewEnabled: boolean;
  toggleCatalogPreview: () => void;
};

const AdminContext = createContext<AdminPreviewContext | null>(null);

export function AdminDataProvider({ children }: { children: ReactNode }) {
  const [catalogPreviewEnabled, setCatalogPreviewEnabled] = useState(true);
  return (
    <AdminContext.Provider
      value={{
        catalogPreviewEnabled,
        toggleCatalogPreview: () => {
          setCatalogPreviewEnabled((enabled) => !enabled);
        },
      }}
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
