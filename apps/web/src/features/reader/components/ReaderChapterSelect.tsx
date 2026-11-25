"use client";

import { useRouter } from "next/navigation";
import { useReaderChapters } from "../hooks/reader.hooks";
import { readerChapterPath } from "../model/reader.keys";
import { ReaderSelect } from "./ReaderSelect";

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
    <div>
      {native ? (
        <label>
          الفصل
          <select
            aria-label="اختيار الفصل"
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
      <div aria-label="صفحات قائمة الفصول">
        <button
          type="button"
          className="button button--small"
          disabled={chapters.page <= 1 || chapters.loading}
          onClick={() => {
            chapters.setPage(chapters.page - 1);
          }}
        >
          صفحة فصول أقل
        </button>
        <span>صفحة {chapters.page}</span>
        <button
          type="button"
          className="button button--small"
          disabled={!chapters.hasNext || chapters.loading}
          onClick={() => {
            chapters.setPage(chapters.page + 1);
          }}
        >
          صفحة فصول أكثر
        </button>
      </div>
      {chapters.loading ? <p role="status">جارٍ تحميل قائمة الفصول.</p> : null}
      {chapters.error ? (
        <p role="status">
          تعذّر تحميل قائمة الفصول. أعد المحاولة.
          <button
            type="button"
            className="button button--small"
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
