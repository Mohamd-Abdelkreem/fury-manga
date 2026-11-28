"use client";

import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  adminUserNoteInputSchema,
  type AdminUserNoteInput,
  type AdminUserStatusInput,
} from "@fury/contracts";
import { ContractRequestError } from "@/services/api/contract-request";
import { adminUsersApi } from "../api/admin-users.api";
import {
  useAdminCommand,
  useAdminQuery,
  useAdminSession,
} from "./admin-session.hooks";

export function useAccountStatusAction(id: string) {
  const { scope } = useAdminSession();
  const client = useQueryClient();
  const command =
    useAdminCommand<Awaited<ReturnType<typeof adminUsersApi.status>>>();
  const review = useAdminQuery(
    ["users", "status-review", id],
    async (signal) => {
      const { role, status, statusVersion } = await adminUsersApi.detail(
        id,
        signal,
      );
      return { role, status, statusVersion };
    },
    false,
  );

  async function change(input: AdminUserStatusInput) {
    await command.run(() => adminUsersApi.status(id, input));
    for (const resource of ["users", "overview"])
      void client.invalidateQueries({
        queryKey: ["admin-live", scope, resource],
      });
  }

  return { change, reload: review.refetch };
}

export function useAccountNoteAction(id: string | undefined) {
  const command =
    useAdminCommand<Awaited<ReturnType<typeof adminUsersApi.note>>>();
  const attempt = useRef<AdminUserNoteInput | null>(null);
  const [content, setContent] = useState("");
  const [feedback, setFeedback] = useState<"saved" | "failed" | null>(null);
  const input = adminUserNoteInputSchema.safeParse({ content });
  const canSave = id !== undefined && input.success && !command.pending;

  function edit(nextContent: string) {
    setContent(nextContent);
    setFeedback(null);
  }

  async function save() {
    if (!canSave) return false;
    setFeedback(null);
    try {
      const noteContent = input.data.content;
      await command.run(() => {
        if (attempt.current?.content !== noteContent)
          attempt.current = {
            content: noteContent,
            attemptId: crypto.randomUUID(),
          };
        return adminUsersApi.note(id, attempt.current);
      });
      attempt.current = null;
      setContent("");
      setFeedback("saved");
      return true;
    } catch (error) {
      if (!(
        error instanceof ContractRequestError &&
        error.code === "COMMAND_PENDING"
      ))
        setFeedback("failed");
      return false;
    }
  }

  return { content, feedback, pending: command.pending, canSave, edit, save };
}
