"use client";

import { MEDIA_SOURCE_TYPES, type MediaClass } from "@fury/contracts";
import Image from "next/image";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";

import { Button } from "@/components/ui/Button/Button";
import {
  FileUploadCard,
  FileUploadControl,
  FileUploadFeedback,
  fileUploadStyles,
} from "@/components/ui/FileUpload/FileUpload";
import { useAdminMediaCandidate } from "../hooks/media.hooks";
import { useMediaPreviewSource } from "../hooks/use-media-preview-source";
import { mediaUploadErrorMessage } from "../model/media-upload-feedback";

type AdminClass = Exclude<MediaClass, "user_avatar" | "chapter_page">;

export function AdminMediaCandidatePicker({
  mediaClass,
  label,
  hint,
  initialAssetId,
  onAssetSelected,
  onCandidateStart,
}: Readonly<{
  mediaClass: AdminClass;
  label: string;
  hint?: ReactNode;
  initialAssetId?: string | null;
  onAssetSelected?: (assetId: string | null) => void;
  onCandidateStart?: () => void;
}>) {
  const { state, select, cancel, clear, load, checkAttempt, retry, available } =
    useAdminMediaCandidate(mediaClass);
  const preview = useMediaPreviewSource(
    state.previewUrl,
    MEDIA_SOURCE_TYPES[mediaClass].some((type) => type === "image/gif"),
  );
  const inputRef = useRef<HTMLInputElement>(null);
  const statusRef = useRef<HTMLDivElement>(null);
  const messageRef = useRef<HTMLParagraphElement>(null);
  const initialAsset = useRef(initialAssetId ?? null);
  const [previewingAttached, setPreviewingAttached] = useState(false);
  const candidateSelectionPending = useRef(false);
  const delivered = useRef<typeof state>(undefined);
  const lastSelectedCandidate = useRef<string | null>(null);
  const busy =
    state.phase === "uploading" ||
    state.phase === "processing" ||
    state.phase === "pending";

  useEffect(() => {
    if (
      state.phase === "error" ||
      state.phase === "accepted" ||
      state.phase === "pending"
    ) {
      (messageRef.current ?? statusRef.current)?.focus();
    }
  }, [state.phase]);

  useEffect(() => {
    const assetId = initialAsset.current;
    if (assetId === null) return;
    let active = true;
    queueMicrotask(() => {
      if (!active || candidateSelectionPending.current) return;
      initialAsset.current = null;
      setPreviewingAttached(true);
      void load(assetId);
    });
    return () => {
      active = false;
    };
  }, [load]);

  useEffect(() => {
    if (
      candidateSelectionPending.current &&
      state.phase === "accepted" &&
      state.assetId !== null &&
      delivered.current !== state
    ) {
      delivered.current = state;
      candidateSelectionPending.current = false;
      lastSelectedCandidate.current = state.assetId;
      onAssetSelected?.(state.assetId);
    }
  }, [onAssetSelected, state]);

  const cancelButton = (
    <Button variant="secondary" size="xs" onClick={cancel}>
      إلغاء الرفع
    </Button>
  );

  const inputId = useId();
  const hintId = hint === undefined ? undefined : `${inputId}-hint`;

  return (
    <FileUploadCard dir="rtl">
      <FileUploadControl
        inputId={inputId}
        inputRef={inputRef}
        label={label}
        hint={
          hintId === undefined ? undefined : <span id={hintId}>{hint}</span>
        }
        ariaDescribedBy={hintId}
        accept={MEDIA_SOURCE_TYPES[mediaClass].join(",")}
        disabled={!available || busy}
        variant="dropzone"
        triggerLabel="اختر صورة"
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = "";
          if (file === undefined) return;
          onCandidateStart?.();
          candidateSelectionPending.current = true;
          setPreviewingAttached(false);
          void select(file);
        }}
      />

      {preview.pending ? <p role="status">جارٍ تجهيز معاينة الصورة…</p> : null}
      {preview.error ? (
        <FileUploadFeedback tone="error" role="alert">
          تعذّر عرض معاينة الصورة.
        </FileUploadFeedback>
      ) : null}
      {preview.url !== null ? (
        <div className={fileUploadStyles["previewCard"]}>
          <div className={fileUploadStyles["previewMedia"]}>
            <Image
              src={preview.url}
              alt={
                state.previewKind === "temporary"
                  ? `معاينة مؤقتة ${label}`
                  : `معاينة ${label}`
              }
              width={160}
              height={180}
              unoptimized
              style={{
                maxWidth: "100%",
                height: "auto",
                objectFit: "contain",
              }}
            />
          </div>
        </div>
      ) : null}

      {state.phase === "uploading" ? (
        <FileUploadFeedback tone="status" actions={cancelButton}>
          <p role="status" aria-live="polite" style={{ margin: 0 }}>
            جارٍ نقل الصورة… {state.progress}%
          </p>
        </FileUploadFeedback>
      ) : null}

      {state.phase === "processing" ? (
        <FileUploadFeedback tone="status" actions={cancelButton}>
          <p role="status" aria-live="polite" style={{ margin: 0 }}>
            اكتمل نقل الملف. يعالج الخادم الصورة الآن، ولم تُحفظ بعد.
          </p>
        </FileUploadFeedback>
      ) : null}

      {state.phase === "pending" ? (
        <FileUploadFeedback
          ref={statusRef}
          tone="status"
          role="status"
          aria-live="polite"
          tabIndex={-1}
          actions={
            <>
              <Button
                variant="secondary"
                size="xs"
                onClick={() => {
                  void checkAttempt();
                }}
              >
                تحقق من المحاولة
              </Button>
            </>
          }
        >
          <p style={{ margin: 0 }}>
            نتيجة الرفع غير مؤكدة بعد. لا تبدأ محاولة أخرى قبل التحقق.
          </p>
        </FileUploadFeedback>
      ) : null}

      {state.phase === "error" ? (
        <FileUploadFeedback
          tone="error"
          actions={
            state.retryMode !== null ? (
              <Button
                variant="secondary"
                size="xs"
                onClick={() => {
                  void retry();
                }}
              >
                {state.retryMode === "check_attempt"
                  ? "تحقق من المحاولة مجددًا"
                  : "إعادة رفع الصورة المختارة"}
              </Button>
            ) : undefined
          }
        >
          <p ref={messageRef} role="alert" tabIndex={-1} style={{ margin: 0 }}>
            {mediaUploadErrorMessage(state.errorCode)}
          </p>
        </FileUploadFeedback>
      ) : null}

      {state.phase === "accepted" ? (
        <FileUploadFeedback
          tone="status"
          role="status"
          aria-live="polite"
          actions={
            <Button
              variant="secondary"
              size="xs"
              onClick={() => {
                candidateSelectionPending.current = false;
                const hadCandidate = lastSelectedCandidate.current !== null;
                lastSelectedCandidate.current = null;
                clear();
                if (hadCandidate) onAssetSelected?.(null);
                inputRef.current?.focus();
              }}
            >
              إزالة المعاينة المحلية
            </Button>
          }
        >
          <p ref={messageRef} tabIndex={-1} style={{ margin: 0 }}>
            {previewingAttached
              ? "هذه معاينة للصورة المرتبطة حاليًا."
              : "اكتمل رفع الصورة. احفظ النموذج لربطها."}
          </p>
        </FileUploadFeedback>
      ) : null}

      {!available ? (
        <p role="status">يلزم حساب مدير نشط وموثق لرفع الصورة.</p>
      ) : null}
    </FileUploadCard>
  );
}
