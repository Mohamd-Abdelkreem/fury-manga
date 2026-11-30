"use client";

import { useRouter } from "next/navigation";
import { useReaderChapters } from "../hooks/reader.hooks";
import { readerChapterPath } from "../model/reader.keys";
import { ReaderSelect } from "./ReaderSelect";
import styles from "./ReaderChapterSelect.module.css";

export function ReaderChapterSelect({
  workSlug,
  chapterNumber,
  native = false,
}: Readonly<{
  workSlug: string;
  chapterNumber: number;
  native?: boolean;
}>) {
  const router = useRouter();
  const chapters = useReaderChapters(workSlug, chapterNumber);
  const navigate = (value: string) => {
    router.push(readerChapterPath(workSlug, Number(value)));
  };
  return (
    <div className={styles["root"]}>
      {native ? (
        <label className={styles["nativeLabel"]}>
          الفصل
          <select
            aria-label="اختيار الفصل"
            className={styles["nativeSelect"]}
            value={String(chapterNumber)}
            onChange={(event) => {
              navigate(event.target.value);
            }}
          >
            {chapters.options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <ReaderSelect
          label="الفصل:"
          value={String(chapterNumber)}
          options={chapters.options}
          onChange={navigate}
        />
      )}
      <div aria-label="صفحات قائمة الفصول" className={styles["pager"]}>
        <button
          type="button"
          className={styles["pageBtn"]}
          disabled={chapters.page <= 1 || chapters.loading}
          onClick={() => {
            chapters.setPage(chapters.page - 1);
          }}
        >
          صفحة فصول أقل
        </button>
        <span className={styles["pageLabel"]}>صفحة {chapters.page}</span>
        <button
          type="button"
          className={styles["pageBtn"]}
          disabled={!chapters.hasNext || chapters.loading}
          onClick={() => {
            chapters.setPage(chapters.page + 1);
          }}
        >
          صفحة فصول أكثر
        </button>
      </div>
      {chapters.loading ? (
        <p role="status" className={styles["status"]}>
          جارٍ تحميل قائمة الفصول.
        </p>
      ) : null}
      {chapters.error ? (
        <p role="status" className={styles["status"]}>
          تعذّر تحميل قائمة الفصول. أعد المحاولة.
          <button
            type="button"
            className={styles["pageBtn"]}
            onClick={() => {
              void chapters.retry();
            }}
          >
            إعادة تحميل الفصول
          </button>
        </p>
      ) : null}
    </div>
  );
}
