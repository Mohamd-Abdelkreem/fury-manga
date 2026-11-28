"use client";

import {
  ChevronDown,
  ChevronUp,
  Image as ImageIcon,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/Button/Button";
import { AdminMediaCandidatePicker } from "@/features/media/components/AdminMediaCandidatePicker";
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
      <AdminMediaCandidatePicker
        mediaClass="chapter_page"
        remainingPageSlots={500 - pages.length}
        batchActive={batchActive}
        onBatchActiveChange={onBatchActiveChange}
        selectionDisabled={selectionDisabled}
        label="ارفع صورة صفحة أو اختر صورة مقبولة"
        onAssetSelected={(assetId) => {
          if (assetId !== null && pages.length < 500) {
            onChange(appendChapterPage(pages, assetId));
          }
        }}
      />
      <p className={styles["subtitle"]}>
        تُحفظ الصورة أولاً في الوسائط. احفظ الفصل لربط الصفحات بالترتيب المعروض.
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
                  disabled={index === 0}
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
                  disabled={index === pages.length - 1}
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
