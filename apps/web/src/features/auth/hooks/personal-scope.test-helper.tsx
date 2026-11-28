import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { AuthUserData } from "@fury/contracts";
import type { ReactNode } from "react";

import { AppearanceAutosaveProvider } from "@/features/account/hooks/use-appearance-autosave";

export const testTime = "2026-11-28T09:00:00.000Z";
export const account = (id: string): AuthUserData => ({
  user: {
    id,
    email: "reader@example.test",
    fullName: "سلمى القارئة",
    role: "USER",
    status: "ACTIVE",
    emailVerifiedAt: testTime,
    createdAt: testTime,
    updatedAt: testTime,
  },
});

export const personalTestClient = (id: string) => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  client.setQueryData(["auth", "session"], account(id));
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <AppearanceAutosaveProvider>{children}</AppearanceAutosaveProvider>
    </QueryClientProvider>
  );
  return { client, wrapper };
};
