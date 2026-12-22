"use client";

import { MEDIA_SOURCE_TYPES } from "@fury/contracts";
import { memo, useId, useState, type ReactNode } from "react";

import { Button } from "@/components/ui/Button/Button";
import {
  FileUploadCard,
  FileUploadControl,
  FileUploadFeedback,
  fileUploadStyles,
} from "@/components/ui/FileUpload/FileUpload";
import { useChapterPageUpload } from "../hooks/use-chapter-page-upload";
import { mediaUploadErrorMessage } from "../model/media-upload-feedback";

const chapterImageTypes = MEDIA_SOURCE_TYPES.chapter_page.join(",");
const MAX_BATCH_SIZE = 300;

type Props = Readonly<{
  pageCount: number;
  disabled: boolean;
  onComplete: (assetIds: string[]) => void;
  onActiveChange: (active: boolean) => void;
}>;

export function ChapterPageBatchUpload({
  pageCount,
  disabled,
  onComplete,
  onActiveChange,
}: Props) {
  const upload = useChapterPageUpload({ onComplete, onActiveChange });
  const inputId = useId();
  const [tooMany, setTooMany] = useState(false);
  const [cancelled, setCancelled] = useState(false);
  const { batch } = upload;
  const remaining = Math.min(MAX_BATCH_SIZE, 500 - pageCount);
  const inputDisabled =
    !upload.available || disabled || batch !== null || remaining <= 0;
  const failedCount =
    batch?.rows.filter(({ state }) => state.status === "failed").length ?? 0;

  return (
    <FileUploadCard dir="rtl">
      <FileUploadControl
        inputId={inputId}
        label="رفع صور جديدة للفصل"
        accept={chapterImageTypes}
        multiple
        disabled={inputDisabled}
        triggerLabel="اختر صورًا"
        onChange={(event) => {
          const files = Array.from(event.currentTarget.files ?? []);
          event.currentTarget.value = "";
          if (inputDisabled || files.length === 0) return;
          setTooMany(files.length > remaining);
          if (files.length > remaining) return;
          setCancelled(false);
          upload.start(files);
        }}
      />
      {!upload.available ? (
        <p role="status">يلزم حساب مدير نشط وموثق لرفع الصور.</p>
      ) : null}
      {tooMany ? (
        <FileUploadFeedback tone="error" role="alert">
          يمكنك رفع {remaining} صورة كحد أقصى في هذه الدفعة. اختر عددًا أقل من
          الصور.
        </FileUploadFeedback>
      ) : null}
      {cancelled ? (
        <FileUploadFeedback tone="status" role="status">
          أُوقف رفع بقية الدفعة. يمكنك حفظ الصفحات التي اكتمل رفعها.
        </FileUploadFeedback>
      ) : null}
      {batch !== null ? (
        <>
          <FileUploadFeedback
            tone="status"
            role="status"
            actions={
              <Button
                variant="secondary"
                size="xs"
                onClick={() => {
                  upload.cancel();
                  setCancelled(true);
                }}
              >
                إيقاف بقية الدفعة
              </Button>
            }
          >
            اكتمل رفع{" "}
            {
              batch.rows.filter(({ state }) => state.status === "accepted")
                .length
            }{" "}
            من {batch.rows.length} صور.
            {failedCount > 0
              ? " يمكنك إعادة محاولة الصور المتعثرة أو تخطيها."
              : null}
          </FileUploadFeedback>
          {batch.pauseCode !== null ? (
            <FileUploadFeedback
              tone="error"
              role="alert"
              actions={
                batch.pauseCode === "RATE_LIMIT_EXCEEDED" ? (
                  <Button
                    variant="secondary"
                    size="xs"
                    disabled={batch.rows.some(
                      ({ state }) => state.status === "uploading",
                    )}
                    onClick={upload.resume}
                  >
                    استكمال الرفع
                  </Button>
                ) : undefined
              }
            >
              {batch.pauseCode === "RATE_LIMIT_EXCEEDED"
                ? "بلغت حد الرفع المؤقت. انتظر حتى يتجدد الحد ثم استكمل الرفع."
                : mediaUploadErrorMessage(batch.pauseCode)}
            </FileUploadFeedback>
          ) : null}
          <ol
            className={fileUploadStyles["batchList"]}
            aria-label="حالة صور الدفعة"
          >
            {batch.rows.map(({ name, state }, index) => {
              const position = pageCount + index + 1;
              return (
                <UploadStatusRow
                  key={index}
                  name={name}
                  position={position}
                  failure={state.status === "failed"}
                  message={
                    state.status === "failed"
                      ? mediaUploadErrorMessage(state.code)
                      : pageStatus[state.status]
                  }
                  actions={
                    state.status === "failed" ? (
                      <>
                        {state.next === "replace" ? (
                          <FileUploadControl
                            inputId={`${inputId}-replacement-${String(index)}`}
                            label={`استبدال الصورة ${String(position)}`}
                            accept={chapterImageTypes}
                            disabled={batch.pauseCode !== null}
                            variant="button"
                            onChange={(event) => {
                              const file = event.currentTarget.files?.[0];
                              event.currentTarget.value = "";
                              if (file !== undefined) upload.retry(index, file);
                            }}
                          />
                        ) : (
                          <Button
                            variant="secondary"
                            size="xs"
                            disabled={batch.pauseCode !== null}
                            aria-label={
                              state.next === "verify"
                                ? `تحقق من رفع الصورة ${String(position)}`
                                : `إعادة محاولة الصورة ${String(position)}`
                            }
                            onClick={() => {
                              upload.retry(index);
                            }}
                          >
                            {state.next === "verify"
                              ? "تحقق من الرفع"
                              : "إعادة المحاولة"}
                          </Button>
                        )}
                        <Button
                          variant="secondary"
                          size="xs"
                          aria-label={`تخطي الصورة ${String(position)}`}
                          onClick={() => {
                            upload.skip(index);
                          }}
                        >
                          تخطي الصورة
                        </Button>
                      </>
                    ) : undefined
                  }
                />
              );
            })}
          </ol>
        </>
      ) : null}
    </FileUploadCard>
  );
}

const pageStatus = {
  queued: "بانتظار الرفع",
  uploading: "جارٍ الرفع والتحقق",
  accepted: "اكتمل الرفع",
  skipped: "تم التخطي",
} as const;

const UploadStatusRow = memo(function UploadStatusRow({
  name,
  position,
  failure,
  message,
  actions,
}: Readonly<{
  name: string;
  position: number;
  failure: boolean;
  message: string;
  actions: ReactNode;
}>) {
  return (
    <li>
      <FileUploadFeedback tone={failure ? "error" : "status"} actions={actions}>
        صورة {position} <bdi>{name}</bdi> {message}
      </FileUploadFeedback>
    </li>
  );
});
