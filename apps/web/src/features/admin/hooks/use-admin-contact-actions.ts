"use client";

import { useQueryClient } from "@tanstack/react-query";
import type { SupportNoteInput, SupportStatusInput } from "@fury/contracts";
import { adminSupportApi } from "../api/admin-support.api";
import { useAdminCommand, useAdminSession } from "./admin-session.hooks";
import { supportDetailKey } from "./admin-support.hooks";

export function useAdminSupportActions() {
  const command =
    useAdminCommand<Awaited<ReturnType<typeof adminSupportApi.detail>>>();
  const { scope } = useAdminSession();
  const client = useQueryClient();

  async function run(
    id: string,
    action: () => Promise<Awaited<ReturnType<typeof adminSupportApi.detail>>>,
  ) {
    const saved = await command.run(action, ["support", "overview"]);
    client.setQueryData<Awaited<ReturnType<typeof adminSupportApi.detail>>>(
      ["admin-live", scope, ...supportDetailKey(id)],
      (current) =>
        current !== undefined && current.version > saved.version
          ? current
          : { ...saved, navigation: saved.navigation ?? current?.navigation },
    );
    return saved;
  }

  return {
    pending: command.pending,
    markRead: (id: string) =>
      run(id, async () => {
        const current = await adminSupportApi.detail(id);
        if (current.status !== "unread") return current;
        return adminSupportApi.status(id, {
          action: "read",
          expectedVersion: current.version,
        });
      }),
    changeStatus: (
      id: string,
      data: SupportStatusInput,
      desiredStatus: string,
    ) =>
      run(id, async () => {
        const current = await adminSupportApi.detail(id);
        if (current.status === desiredStatus) return current;
        return adminSupportApi.status(id, data);
      }),
    saveNote: (id: string, data: SupportNoteInput) =>
      run(id, async () => {
        const current = await adminSupportApi.detail(id);
        if (current.internalNote === data.internalNote) return current;
        return adminSupportApi.note(id, data);
      }),
  };
}
