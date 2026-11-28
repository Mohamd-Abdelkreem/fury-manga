import { useRef, useState } from "react";
import { adminUserStatusInputSchema } from "@fury/contracts";
import { TextAreaInput } from "@/components/ui/FormInput/FormInput";
import { ContractRequestError } from "@/services/api/contract-request";
import { useAccountStatusAction } from "../../hooks/use-admin-user-actions";
import { ADMIN_USER_STATUS_LABELS } from "../../types/admin.types";
import { AdminConfirmDialog } from "../AdminConfirmDialog/AdminConfirmDialog";
import { AdminNoticeBanner } from "../AdminNoticeBanner/AdminNoticeBanner";

interface AdminAccountStatusDialogProps {
  user: { id: string; name: string; statusVersion: number };
  target: "active" | "suspended";
  onCancel: () => void;
  onConfirmed: () => void;
}

export function AdminAccountStatusDialog({
  user,
  target,
  onCancel,
  onConfirmed,
}: AdminAccountStatusDialogProps) {
  const status = useAccountStatusAction(user.id);
  const reasonField = useRef<HTMLTextAreaElement>(null);
  const inFlight = useRef(false);
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState("");
  const [version, setVersion] = useState<number | null>(user.statusVersion);
  const [warning, setWarning] = useState("");
  const isSuspension = target === "suspended";
  const input = adminUserStatusInputSchema.safeParse({
    status: target,
    expectedVersion: version,
    ...(isSuspension ? { reason } : {}),
  });

  async function refreshReview() {
    setVersion(null);
    const fresh = await status.reload();
    if (!fresh.isSuccess) {
      setWarning("تعذر تحميل الحالة الحالية. حدّث حالة الحساب قبل التأكيد.");
      return;
    }
    const current = fresh.data;
    const canConfirm =
      current.role === "user" &&
      current.status === (isSuspension ? "active" : "suspended");
    setVersion(canConfirm ? current.statusVersion : null);
    const label = ADMIN_USER_STATUS_LABELS[current.status];
    setWarning(
      canConfirm
        ? `تغيّرت حالة الحساب. الحالة الحالية: ${label}. راجع الطلب وأكّده من جديد.`
        : `الحالة الحالية: ${label}. الإجراء غير متاح في الحالة الحالية.`,
    );
  }

  async function run(action: () => Promise<void>) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    try {
      await action();
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  async function confirm() {
    if (!input.success) return;
    try {
      await status.change(input.data);
      onConfirmed();
    } catch (error) {
      if (
        error instanceof ContractRequestError &&
        (error.code === "VERSION_CONFLICT" ||
          error.code === "USER_STATUS_INVALID")
      ) {
        await refreshReview();
        return;
      }
      setWarning("تعذر تأكيد تحديث الحساب. راجع الطلب وأعد المحاولة.");
    }
  }

  return (
    <AdminConfirmDialog
      isOpen
      title={
        isSuspension ? "تأكيد تعليق حساب المستخدم" : "تأكيد إلغاء تعليق الحساب"
      }
      description={
        isSuspension
          ? `هل تريد تعليق حساب (${user.name})؟ سينتهي وصوله إلى حسابه حتى استعادة نشاطه. يلزم تسجيل سبب التعليق لتأكيد الإجراء.`
          : `هل تريد إعادة تنشيط حساب (${user.name})؟ سيتمكن المستخدم من تسجيل الدخول مجددًا.`
      }
      confirmLabel={isSuspension ? "تأكيد التعليق" : "تأكيد إعادة التنشيط"}
      busy={busy}
      confirmDisabled={!input.success}
      {...(isSuspension ? { initialFocusRef: reasonField } : {})}
      onCancel={onCancel}
      onConfirm={() => {
        void run(confirm);
      }}
    >
      {isSuspension ? (
        <TextAreaInput
          ref={reasonField}
          label="سبب التعليق"
          required
          requiredMark
          rows={2}
          maxLength={1000}
          value={reason}
          readOnly={busy}
          onChange={(event) => {
            setReason(event.currentTarget.value);
          }}
        />
      ) : null}
      {warning !== "" ? (
        <AdminNoticeBanner
          title="راجع حالة الحساب"
          description={warning}
          {...(version === null && !busy
            ? {
                actionLabel: "تحديث حالة الحساب",
                onAction: () => {
                  void run(refreshReview);
                },
              }
            : {})}
        />
      ) : null}
    </AdminConfirmDialog>
  );
}
