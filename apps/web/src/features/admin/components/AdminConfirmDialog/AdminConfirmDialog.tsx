import React, { useEffect, useRef } from "react";
import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/Button/Button";
import styles from "./AdminConfirmDialog.module.css";

interface AdminConfirmDialogProps {
  isOpen: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  busy?: boolean;
  cancelDisabled?: boolean;
  confirmDisabled?: boolean;
  initialFocusRef?: React.RefObject<HTMLElement | null>;
  children?: React.ReactNode;
  onConfirm?: () => void;
  onCancel: () => void;
}

export function AdminConfirmDialog({
  isOpen,
  title,
  description,
  confirmLabel = "تأكيد",
  cancelLabel = "إلغاء",
  busy = false,
  cancelDisabled = false,
  confirmDisabled = false,
  initialFocusRef,
  children,
  onConfirm,
  onCancel,
}: AdminConfirmDialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const confirmBtnRef = useRef<HTMLButtonElement>(null);
  const cancelBtnRef = useRef<HTMLButtonElement>(null);
  const canConfirm = onConfirm !== undefined;
  const canCancel = !busy && !cancelDisabled;

  useEffect(() => {
    if (!isOpen) return;

    const opener = document.activeElement;
    (
      initialFocusRef?.current ??
      (canConfirm ? confirmBtnRef : cancelBtnRef).current
    )?.focus();

    return () => {
      if (opener instanceof HTMLElement && opener.isConnected) {
        opener.focus();
      }
    };
  }, [canConfirm, initialFocusRef, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    if (busy) dialogRef.current?.focus();
    else if (document.activeElement === dialogRef.current)
      (
        initialFocusRef?.current ??
        (confirmBtnRef.current?.disabled === false
          ? confirmBtnRef.current
          : cancelBtnRef.current)
      )?.focus();
  }, [isOpen, busy, initialFocusRef]);

  const onDialogKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      if (canCancel) onCancel();
      return;
    }
    if (event.key !== "Tab") return;
    if (busy) {
      event.preventDefault();
      return;
    }

    const controls = dialogRef.current?.querySelectorAll<HTMLElement>(
      "button:not(:disabled), input:not(:disabled), textarea:not(:disabled)",
    );
    if (!controls || controls.length === 0) return;

    const first = controls.item(0);
    const last = controls.item(controls.length - 1);
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className={styles["backdrop"]}
      onClick={(e) => {
        if (canCancel && e.target === e.currentTarget) {
          onCancel();
        }
      }}
    >
      <div
        ref={dialogRef}
        className={styles["dialog"]}
        data-has-content={children === undefined ? undefined : true}
        onKeyDown={onDialogKeyDown}
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        aria-describedby="confirm-dialog-desc"
        tabIndex={-1}
      >
        <div className={styles["header"]}>
          <div className={styles["iconWrapper"]} aria-hidden="true">
            <AlertCircle className={styles["icon"]} />
          </div>
          <div className={styles["textGroup"]}>
            <h3 id="confirm-dialog-title" className={styles["title"]}>
              {title}
            </h3>
            <p id="confirm-dialog-desc" className={styles["description"]}>
              {description}
            </p>
          </div>
        </div>

        {children}
        {busy ? <p role="status">جارٍ تأكيد الطلب…</p> : null}

        <div className={styles["footer"]}>
          <Button
            variant="secondary"
            size="md"
            ref={cancelBtnRef}
            onClick={onCancel}
            disabled={!canCancel}
          >
            {cancelLabel}
          </Button>
          <Button
            ref={confirmBtnRef}
            variant="dangerSolid"
            size="md"
            onClick={onConfirm}
            disabled={busy || !canConfirm || confirmDisabled}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
