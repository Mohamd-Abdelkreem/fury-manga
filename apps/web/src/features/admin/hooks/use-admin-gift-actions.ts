"use client";

import { useState } from "react";
import type {
  GiftGrantDto,
  IssueGiftGrantInput,
  RevokeGiftGrantInput,
} from "@fury/contracts";
import { getAuthGeneration } from "@/features/auth/hooks/auth.session-generation";
import {
  ContractRequestError,
  hasUncertainOutcome,
} from "@/services/api/contract-request";
import { adminGiftsApi } from "../api/admin-gifts.api";
import { useAdminCommand, useAdminSession } from "./admin-session.hooks";

const affected = ["gifts", "gift-history", "users"];

type GrantAttempt = {
  scope: string;
  input: IssueGiftGrantInput & { grantId: string };
};

export function useGiftGrantActions() {
  const { actor, scope, revision } = useAdminSession();
  const command = useAdminCommand<{
    receipt: GiftGrantDto;
    outcome: "confirmed" | "existing";
  }>();
  const revoke = useAdminCommand<GiftGrantDto>();
  const [attempt, setAttempt] = useState<GrantAttempt | null>(null);
  const recovery = attempt?.scope === scope ? attempt : null;

  async function issue(input: IssueGiftGrantInput) {
    return command.run(async () => {
      if (scope === null || actor === null)
        throw new ContractRequestError("ACCESS_FENCED", 403);
      let intended: GrantAttempt["input"];
      if (recovery !== null) {
        const { giftId, userId } = recovery.input;
        if (giftId === input.giftId && userId === input.userId) {
          intended = recovery.input;
        } else {
          try {
            await adminGiftsApi.issue({
              giftId,
              userId,
              grantId: recovery.input.grantId,
              reconcileOnly: true,
            });
          } catch (error) {
            if (
              !(error instanceof ContractRequestError) ||
              error.code !== "GIFT_INELIGIBLE"
            )
              throw error;
          }
          if (getAuthGeneration().revision !== revision)
            throw new ContractRequestError("ACCESS_FENCED", 403);
          setAttempt(null);
          intended = { ...input, grantId: crypto.randomUUID() };
        }
      } else intended = { ...input, grantId: crypto.randomUUID() };

      try {
        const receipt = await adminGiftsApi.issue(intended);
        setAttempt(null);
        return {
          receipt,
          outcome:
            receipt.id === intended.grantId &&
            receipt.grantedByUserId === actor.id
              ? "confirmed"
              : "existing",
        };
      } catch (error) {
        setAttempt(
          hasUncertainOutcome(error) ? { scope, input: intended } : null,
        );
        throw error;
      }
    }, affected);
  }

  return {
    pending: command.pending || revoke.pending,
    recovery: recovery?.input,
    issue,
    revoke: (input: RevokeGiftGrantInput) =>
      revoke.run(() => adminGiftsApi.revoke(input), affected),
  };
}
