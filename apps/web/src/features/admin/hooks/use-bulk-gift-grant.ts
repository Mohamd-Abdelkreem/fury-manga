"use client";

import { useRef, useState } from "react";
import {
  confirmBulkGiftGrantInputSchema,
  giftIdSchema,
  type BulkGiftGrantConfirmation,
  type BulkGiftGrantPreview,
  type BulkGiftGrantProgress,
  type BulkGiftGrantReconciliation,
  type ConfirmBulkGiftGrantInput,
} from "@fury/contracts";
import { getAuthGeneration } from "@/features/auth/hooks/auth.session-generation";
import { ContractRequestError } from "@/services/api/contract-request";
import { adminGiftsApi } from "../api/admin-gifts.api";
import {
  useAdminCommand,
  useAdminQuery,
  useAdminSession,
} from "./admin-session.hooks";

function readOperation(key: string | null) {
  try {
    return key === null
      ? undefined
      : giftIdSchema.safeParse(sessionStorage.getItem(key)).data;
  } catch {
    return undefined;
  }
}

function rememberOperation(key: string | null, id: string) {
  if (key === null) return;
  try {
    sessionStorage.setItem(key, id);
  } catch {
    // In-memory reconciliation remains available when storage is disabled.
  }
}

function forgetOperation(key: string | null, id: string) {
  try {
    if (key !== null && readOperation(key) === id)
      sessionStorage.removeItem(key);
  } catch {
    // An older settlement must not erase a newer operation's reference.
  }
}

export function useBulkGiftGrant() {
  const { scope, revision } = useAdminSession();
  const storageKey = scope === null ? null : `fury.bulk-gift.${scope}`;
  const [operation, setOperation] = useState<{
    key: string | null;
    id?: string | undefined;
    confirmed?: BulkGiftGrantProgress;
    hasRetryInput?: true;
    notStarted?: true;
  }>(() => ({ key: storageKey, id: readOperation(storageKey) }));
  if (operation.key !== storageKey)
    setOperation({ key: storageKey, id: readOperation(storageKey) });
  const { id, confirmed, hasRetryInput, notStarted } =
    operation.key === storageKey ? operation : {};
  const pendingAttempt = useRef<{
    key: string | null;
    operationId: string;
    input: ConfirmBulkGiftGrantInput;
  } | null>(null);
  const command = useAdminCommand<BulkGiftGrantConfirmation>();
  const reconciliation = useAdminCommand<BulkGiftGrantReconciliation>();
  const receipt = useAdminQuery(
    ["bulk-gift", id],
    (signal) => adminGiftsApi.progress(id ?? "", signal),
    id !== undefined,
  );
  const received = receipt.data?.operationId === id ? receipt.data : undefined;
  const progress =
    confirmed?.state === "completed" ? confirmed : (received ?? confirmed);
  const recoveryRequired = id !== undefined && progress === undefined;
  const blocksNewConfirmation =
    recoveryRequired || progress?.state === "pending";

  async function confirm(
    preview: BulkGiftGrantPreview,
    copy: Pick<
      ConfirmBulkGiftGrantInput,
      "reason" | "notificationTitle" | "notificationBody"
    >,
  ) {
    const parsed = confirmBulkGiftGrantInputSchema.safeParse({
      giftId: preview.confirmation.giftId,
      confirmation: preview.confirmation,
      ...copy,
    });
    if (!parsed.success)
      throw new ContractRequestError("VALIDATION_ERROR", 400);
    if (
      progress?.state === "completed" &&
      progress.operationId === preview.operationId
    )
      return progress;
    const original =
      progress?.state !== "completed" &&
      pendingAttempt.current?.key === storageKey
        ? pendingAttempt.current
        : null;
    const submittedBefore = original?.operationId === preview.operationId;
    if (blocksNewConfirmation && !submittedBefore)
      throw new ContractRequestError("PENDING_RECOVERY", 409);
    return command.run(async () => {
      const savedId = readOperation(storageKey);
      if (
        savedId !== undefined &&
        savedId !== id &&
        savedId !== preview.operationId
      )
        throw new ContractRequestError("PENDING_RECOVERY", 409);
      const current = original ?? {
        key: storageKey,
        operationId: preview.operationId,
        input: parsed.data,
      };
      pendingAttempt.current = current;
      rememberOperation(storageKey, current.operationId);
      let result: BulkGiftGrantConfirmation | undefined;
      if (submittedBefore) {
        try {
          result = await readConfirmed(current.operationId);
        } catch (error) {
          setOperation({
            key: storageKey,
            id: current.operationId,
            hasRetryInput: true,
          });
          throw error;
        }
      }
      if (getAuthGeneration().revision !== revision)
        throw new ContractRequestError("ACCESS_FENCED", 403);
      try {
        result ??= await adminGiftsApi.confirm(current.input);
      } catch (error) {
        const closed =
          error instanceof ContractRequestError &&
          (error.code === "GIFT_INELIGIBLE" ||
            error.code === "GIFT_CONFIRMATION_CLOSED");
        if (!closed) {
          setOperation({
            key: storageKey,
            id: current.operationId,
            hasRetryInput: true,
          });
        } else {
          pendingAttempt.current = null;
          forgetOperation(storageKey, current.operationId);
          setOperation({ key: storageKey });
        }
        throw error;
      }
      pendingAttempt.current = null;
      if (result.state === "changed") {
        forgetOperation(storageKey, current.operationId);
        setOperation({ key: storageKey });
      } else
        setOperation({
          key: storageKey,
          id: result.operationId,
          confirmed: result,
        });
      return result;
    }, ["gifts", "gift-history", "users", "bulk-gift"]);
  }

  async function resume(operationId: string) {
    if (id !== operationId)
      throw new ContractRequestError("PENDING_RECOVERY", 409);
    const result = await command.run(async () => {
      const prior = await adminGiftsApi.progress(operationId);
      if (getAuthGeneration().revision !== revision)
        throw new ContractRequestError("ACCESS_FENCED", 403);
      return prior.state === "completed"
        ? prior
        : adminGiftsApi.resume(operationId);
    }, ["gifts", "gift-history", "users", "bulk-gift"]);
    if (pendingAttempt.current?.operationId === operationId)
      pendingAttempt.current = null;
    if (result.state !== "changed")
      setOperation({ key: storageKey, id: operationId, confirmed: result });
    return result;
  }

  async function retryReceipt() {
    if (id === undefined || reconciliation.pending) return;
    if (hasRetryInput || !isMissingReceipt(receipt.error)) {
      await receipt.refetch({ cancelRefetch: false });
      return;
    }
    try {
      const result = await reconciliation.run(async () => {
        const outcome = await adminGiftsApi.reconcile(id);
        if (outcome.operationId !== id)
          throw new ContractRequestError("INVALID_RESPONSE", 0);
        return outcome;
      });
      if (result.state === "not_started") {
        forgetOperation(storageKey, id);
        setOperation({ key: storageKey, notStarted: true });
      } else setOperation({ key: storageKey, id, confirmed: result });
    } catch {
      // The original receipt and its existing retry action remain available.
    }
  }

  return {
    confirm,
    resume,
    commandPending: command.pending || reconciliation.pending,
    progress,
    blocksNewConfirmation,
    recoveryRequired,
    notStarted,
    receiptError: receipt.isError && recoveryRequired,
    retryReceipt,
  };
}

async function readConfirmed(id: string) {
  try {
    return await adminGiftsApi.progress(id);
  } catch (error) {
    if (!isMissingReceipt(error)) throw error;
    return undefined;
  }
}

function isMissingReceipt(error: unknown) {
  return (
    error instanceof ContractRequestError &&
    error.status === 404 &&
    error.code === "NOT_FOUND"
  );
}
