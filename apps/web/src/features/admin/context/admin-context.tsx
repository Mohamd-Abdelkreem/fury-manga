"use client";

import { createContext, useContext, type ReactNode } from "react";

const AdminContext = createContext<Record<string, never> | null>(null);
const empty = {};
export function AdminDataProvider({ children }: { children: ReactNode }) {
  return (
    <AdminContext.Provider value={empty}>{children}</AdminContext.Provider>
  );
}
export function useAdminData() {
  const context = useContext(AdminContext);
  if (context === null) throw new Error("Missing AdminDataProvider.");
  return context;
}
