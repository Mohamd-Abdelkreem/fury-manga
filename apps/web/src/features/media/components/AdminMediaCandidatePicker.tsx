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
import {
  useAdminMediaCandidate,
  useAdminMediaList,
} from "../hooks/media.hooks";
import { useMediaPreviewSource } from "../hooks/use-media-preview-source";

type AdminClass = Exclude<MediaClass, "user_avatar">;

const errorMessages: Record<string, string> = {
  MEDIA_INVALID_FILE: "ملف الصورة غير صالح لهذا النوع.",
  MEDIA_LIMIT_EXCEEDED: "تجاوزت الصورة الحد المسموح.",
  MEDIA_PROCESSING_BUSY: "الخادم مشغول بمعالجة الصور. أعد المحاولة لاحقًا.",
  MEDIA_UNSUPPORTED_TYPE: "صيغة الصورة غير مدعومة.",
  UPLOAD_ATTEMPT_CONFLICT: "تعارضت محاولة الرفع. اختر الملف مرة أخرى.",
  UPLOAD_INCOMPLETE: "لم يكتمل الرفع. اختر الملف مرة أخرى.",
  NOT_FOUND: "لم تصل محاولة الرفع إلى الخادم. أعد رفع الصورة المختارة.",
  FORBIDDEN: "لا تملك صلاحية رفع هذه الصورة.",
  UNAUTHORIZED: "انتهت صلاحية الجلسة. سجّل الدخول مجددًا.",
  RATE_LIMIT_EXCEEDED: "تم تجاوز حد محاولات الرفع. حاول لاحقًا.",
  MEDIA_UNAVAILABLE:
    "تعذر التحقق من الصورة. تحقق من المحاولة أو اختر الملف مجددًا.",
  VERSION_CONFLICT:
    "تغيرت الوسائط منذ آخر عرض. حدّث القائمة قبل إعادة المحاولة.",
  MEDIA_IN_USE: "الصورة مستخدمة حاليًا ولا يمكن حذفها.",
};

const messageForError = (code: string | null): string =>
  errorMessages[code ?? ""] ?? "تعذر إكمال طلب الوسائط. اختر الملف مرة أخرى.";

export function AdminMediaCandidatePicker({
  mediaClass,
  label,
  hint,
  initialAssetId,
  onAssetSelected,
  onCandidateStart,
  remainingPageSlots,
  batchActive = false,
  onBatchActiveChange,
  selectionDisabled = false,
  showSavedMedia = true,
}: Readonly<{
  mediaClass: AdminClass;
  label: string;
  hint?: ReactNode;
  initialAssetId?: string | null;
  onAssetSelected?: (assetId: string | null) => void;
  onCandidateStart?: () => void;
  remainingPageSlots?: number;
  batchActive?: boolean;
  onBatchActiveChange?: (active: boolean) => void;
  selectionDisabled?: boolean;
  showSavedMedia?: boolean;
}>) {
  const { state, select, cancel, clear, load, checkAttempt, retry, available } =
    useAdminMediaCandidate(mediaClass);
  const list = useAdminMediaList(mediaClass, { enabled: showSavedMedia });
  const preview = useMediaPreviewSource(
    state.previewUrl,
    MEDIA_SOURCE_TYPES[mediaClass].some((type) => type === "image/gif"),
  );
  const inputRef = useRef<HTMLInputElement>(null);
  const statusRef = useRef<HTMLDivElement>(null);
  const messageRef = useRef<HTMLParagraphElement>(null);
  const initialAsset = useRef(initialAssetId ?? null);
  const [previewSource, setPreviewSource] = useState<
    "attached" | "candidate" | "preview" | "none"
  >("none");
  const candidateSelectionPending = useRef(false);
  const queuedFiles = useRef<File[]>([]);
  const delivered = useRef<typeof state>(undefined);
  const [tooManyFiles, setTooManyFiles] = useState(false);
  const [batchCancelled, setBatchCancelled] = useState(false);
  const lastSelectedCandidate = useRef<string | null>(null);
  const multiple = mediaClass === "chapter_page";
  const busy =
    state.phase === "uploading" ||
    state.phase === "processing" ||
    state.phase === "pending";
  const savedAssets = list.data?.items ?? [];
  const unresolvedPage =
    multiple && state.phase === "error" && state.retryMode === "check_attempt";

  useEffect(
    () => () => {
      onBatchActiveChange?.(false);
    },
    [onBatchActiveChange],
  );

  useEffect(() => {
    if (!available || state.phase === "idle") queuedFiles.current = [];
  }, [available, state.phase]);

  useEffect(() => {
    if (batchCancelled) {
      statusRef.current?.focus();
      return;
    }
    if (
      state.phase === "error" ||
      state.phase === "accepted" ||
      state.phase === "pending"
    ) {
      (messageRef.current ?? statusRef.current)?.focus();
    }
  }, [batchCancelled, state.phase]);

  useEffect(() => {
    const assetId = initialAsset.current;
    if (assetId !== null) {
      initialAsset.current = null;
      setPreviewSource("attached");
      void load(assetId);
    }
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
      const next = queuedFiles.current.shift();
      if (next !== undefined) {
        candidateSelectionPending.current = true;
        void select(next);
      } else if (batchActive) {
        onBatchActiveChange?.(false);
      }
    }
  }, [batchActive, onAssetSelected, onBatchActiveChange, select, state]);

  function cancelUpload() {
    if (!batchActive) {
      cancel();
      return;
    }
    queuedFiles.current = [];
    candidateSelectionPending.current = false;
    lastSelectedCandidate.current = null;
    setPreviewSource("none");
    clear();
    setBatchCancelled(true);
    setTooManyFiles(false);
    onBatchActiveChange?.(false);
  }

  const cancelButton = (
    <Button variant="secondary" size="xs" onClick={cancelUpload}>
      {batchActive ? "إلغاء بقية الدفعة" : "إلغاء الرفع"}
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
        disabled={
          !available ||
          selectionDisabled ||
          busy ||
          unresolvedPage ||
          remainingPageSlots === 0 ||
          (batchActive && state.phase !== "error")
        }
        multiple={multiple}
        variant="dropzone"
        triggerLabel="اختر صورة"
        onChange={(event) => {
          const [file, ...remaining] = Array.from(
            event.currentTarget.files ?? [],
          );
          const continuing = batchActive && state.phase === "error";
          if (file !== undefined) {
            const queue = continuing ? queuedFiles.current : remaining;
            const exceedsLimit =
              multiple &&
              ((continuing && remaining.length > 0) ||
                queue.length + 1 > (remainingPageSlots ?? 500));
            setTooManyFiles(exceedsLimit);
            if (!exceedsLimit) {
              queuedFiles.current = multiple ? queue : [];
              setBatchCancelled(false);
              if (multiple && !batchActive) {
                onBatchActiveChange?.(true);
              }
              onCandidateStart?.();
              candidateSelectionPending.current = true;
              setPreviewSource("candidate");
              void select(file);
            }
          }
          event.currentTarget.value = "";
        }}
      />
      {tooManyFiles ? (
        <FileUploadFeedback tone="error" role="alert">
          {batchActive
            ? "اختر صورة واحدة لاستبدال الصورة التي لم تُرفع، ثم تُستكمل الدفعة."
            : "تجاوز عدد الصفحات الحد المسموح. اختر عددًا أقل من الصور."}
        </FileUploadFeedback>
      ) : null}
      {batchCancelled ? (
        <FileUploadFeedback
          ref={statusRef}
          tone="status"
          role="status"
          aria-live="polite"
          tabIndex={-1}
        >
          أُوقف رفع بقية الدفعة. يمكنك حفظ الصفحات الظاهرة في قائمة الفصل
          بالترتيب الحالي.
        </FileUploadFeedback>
      ) : null}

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
              {batchActive ? cancelButton : null}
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
            batchActive || state.retryMode !== null ? (
              <>
                {state.retryMode !== null ? (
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
                ) : null}
                {batchActive ? cancelButton : null}
              </>
            ) : undefined
          }
        >
          <p ref={messageRef} role="alert" tabIndex={-1} style={{ margin: 0 }}>
            {messageForError(state.errorCode)}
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
                setPreviewSource("none");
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
            {previewSource === "candidate"
              ? "حُفظت الصورة في الوسائط فقط. لم تُحفظ بيانات العمل أو الفصل أو الهدية."
              : previewSource === "attached"
                ? "هذه معاينة خاصة للوسيط المرتبط بالعمل المحفوظ؛ لم يتغير الربط."
                : "هذه معاينة خاصة للوسيط؛ لم يتغير الربط المحفوظ."}
          </p>
        </FileUploadFeedback>
      ) : null}

      {available && showSavedMedia ? (
        <section
          aria-label={`الوسائط المحفوظة: ${label}`}
          className={fileUploadStyles["assetsSection"]}
        >
          <h4 className={fileUploadStyles["assetsHeading"]}>
            وسائط محفوظة لهذا النوع
          </h4>
          {list.isPending ? (
            <p role="status" aria-live="polite">
              جارٍ تحميل الوسائط المحفوظة…
            </p>
          ) : null}
          {list.isError ? (
            <FileUploadFeedback
              tone="error"
              role="alert"
              actions={
                <Button
                  variant="secondary"
                  size="xs"
                  onClick={() => {
                    void list.refetch();
                  }}
                >
                  إعادة المحاولة
                </Button>
              }
            >
              <p style={{ margin: 0 }}>تعذر تحميل الوسائط المحفوظة بأمان.</p>
            </FileUploadFeedback>
          ) : null}
          {!list.isPending && !list.isError && savedAssets.length === 0 ? (
            <p className={fileUploadStyles["assetMeta"]}>
              لا توجد وسائط محفوظة لهذا النوع.
            </p>
          ) : null}
          {savedAssets.length > 0 ? (
            <ul className={fileUploadStyles["assetsList"]}>
              {savedAssets.map((asset) => (
                <li key={asset.id} className={fileUploadStyles["assetItem"]}>
                  <span dir="ltr" className={fileUploadStyles["assetMeta"]}>
                    {asset.width} × {asset.height}
                  </span>
                  <div className={fileUploadStyles["assetActions"]}>
                    <Button
                      variant="secondary"
                      size="xs"
                      disabled={
                        multiple &&
                        (selectionDisabled ||
                          batchActive ||
                          busy ||
                          unresolvedPage)
                      }
                      onClick={() => {
                        setPreviewSource("preview");
                        void load(asset.id);
                      }}
                    >
                      معاينة الوسيط
                    </Button>
                    <Button
                      variant="subtle"
                      size="xs"
                      disabled={
                        multiple &&
                        (selectionDisabled ||
                          batchActive ||
                          busy ||
                          unresolvedPage ||
                          remainingPageSlots === 0)
                      }
                      onClick={() => {
                        onCandidateStart?.();
                        candidateSelectionPending.current = false;
                        setPreviewSource("candidate");
                        void load(asset.id).then((loaded) => {
                          if (loaded) {
                            lastSelectedCandidate.current = asset.id;
                            onAssetSelected?.(asset.id);
                          }
                        });
                      }}
                    >
                      اختيار هذا الوسيط
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          ) : null}
          {list.isFetching && !list.isPending ? (
            <p role="status" aria-live="polite">
              جارٍ تحديث القائمة…
            </p>
          ) : null}
        </section>
      ) : null}
      {!available ? (
        <p role="status">يلزم حساب مدير نشط وموثق لرفع الصورة.</p>
      ) : null}
    </FileUploadCard>
  );
}
