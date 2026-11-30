"use client";

import {
  ChevronDown,
  ChevronUp,
  Image as ImageIcon,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/Button/Button";
import { ChapterPageBatchUpload } from "@/features/media/components/ChapterPageBatchUpload";
import {
  appendChapterPage,
  moveChapterPage,
  type EditableChapterPage,
} from "../../model/admin-chapter-editor";
import styles from "./AdminChapterForm.module.css";

export function IllustratedChapterEditor({
  pages,
  onChange,
  batchActive,
  onBatchActiveChange,
  selectionDisabled,
}: Readonly<{
  pages: readonly EditableChapterPage[];
  onChange: (pages: EditableChapterPage[]) => void;
  batchActive: boolean;
  onBatchActiveChange: (active: boolean) => void;
  selectionDisabled: boolean;
}>) {
  return (
    <section className={styles["card"]} aria-label="صفحات الفصل المصور">
      <div className={styles["cardHeader"]}>
        <h2 className={styles["cardTitle"]}>
          <ImageIcon className={styles["cardIcon"]} /> صفحات الفصل المصور (
          {pages.length})
        </h2>
      </div>
      <ChapterPageBatchUpload
        pageCount={pages.length}
        onActiveChange={onBatchActiveChange}
        disabled={selectionDisabled}
        onComplete={(assetIds) => {
          onChange(appendChapterPage(pages, ...assetIds));
        }}
      />
      <p className={styles["subtitle"]}>
        بعد اكتمال الرفع، احفظ الفصل لربط الصفحات بالترتيب المعروض.
      </p>
      {pages.length === 0 ? (
        <p className={styles["emptyStateText"]}>
          لا توجد صفحات مرتبطة بهذه المسودة.
        </p>
      ) : (
        <ol className={styles["pagesGrid"]}>
          {pages.map((page, index) => (
            <li
              key={page.id ?? `${page.assetId}-${String(index)}`}
              className={styles["pageCard"]}
            >
              <div className={styles["pageHeader"]}>
                <span>صفحة {String(index + 1)}</span>
                <span>
                  {page.assetStatus === "unavailable"
                    ? "الصورة غير متاحة"
                    : page.id === undefined
                      ? "مرشحة للفصل"
                      : "محفوظة في الفصل"}
                </span>
              </div>
              <div className={styles["pageActions"]}>
                <Button
                  variant="secondary"
                  size="iconSm"
                  disabled={batchActive || index === 0}
                  aria-label={`تحريك الصفحة ${String(index + 1)} للأعلى`}
                  onClick={() => {
                    onChange(moveChapterPage(pages, index, -1));
                  }}
                >
                  <ChevronUp aria-hidden="true" />
                </Button>
                <Button
                  variant="secondary"
                  size="iconSm"
                  disabled={batchActive || index === pages.length - 1}
                  aria-label={`تحريك الصفحة ${String(index + 1)} للأسفل`}
                  onClick={() => {
                    onChange(moveChapterPage(pages, index, 1));
                  }}
                >
                  <ChevronDown aria-hidden="true" />
                </Button>
                <Button
                  variant="danger"
                  size="iconSm"
                  disabled={batchActive}
                  aria-label={`إزالة الصفحة ${String(index + 1)}`}
                  onClick={() => {
                    onChange(
                      pages.filter((_, pageIndex) => pageIndex !== index),
                    );
                  }}
                >
                  <Trash2 aria-hidden="true" />
                </Button>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
