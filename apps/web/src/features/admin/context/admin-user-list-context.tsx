"use client";

import { createContext, useContext, useState, type ReactNode } from "react";

const initial = {
  search: "",
  status: "all",
  gifts: "all",
  role: "all",
  page: 1,
};
type Filters = typeof initial;
const UserListContext = createContext<
  [Filters, (filters: Filters) => void] | null
>(null);

export function AdminUserListProvider({ children }: { children: ReactNode }) {
  const state = useState(initial);
  return (
    <UserListContext.Provider value={state}>
      {children}
    </UserListContext.Provider>
  );
}

export function useUserListFilters() {
  const context = useContext(UserListContext);
  if (context === null) throw new Error("Missing AdminUserListProvider.");
  return context;
}
