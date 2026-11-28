"use client";

import { QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";

import { AppearanceAutosaveProvider } from "@/features/account/hooks/use-appearance-autosave";
import { createQueryClient } from "@/shared/query/query-client";

export function AppProviders({ children }: Readonly<{ children: ReactNode }>) {
  const [queryClient] = useState(() => createQueryClient());
  return (
    <QueryClientProvider client={queryClient}>
      <AppearanceAutosaveProvider>{children}</AppearanceAutosaveProvider>
    </QueryClientProvider>
  );
}
