"use client";

import Link from "next/link";
import { useReaderResume, useReaderSession } from "../hooks/reader.hooks";
import { readerChapterPath } from "../model/reader.keys";

/** The existing Work-detail action uses the same authoritative resume as library. */
export function WorkResume({
  workSlug,
  className,
}: Readonly<{
  workSlug: string;
  className?: string | undefined;
}>) {
  const session = useReaderSession();
  const resume = useReaderResume(workSlug);
  if (!session.enabled) return null;
  if (resume.isError)
    return (
      <div className={className}>
        <p role="status">تعذّر التحقق من موضع القراءة. أعد المحاولة.</p>
        <button
          type="button"
          className="button button--small"
          onClick={() => {
            void resume.refetch();
          }}
        >
          التحقق من موضع القراءة
        </button>
      </div>
    );
  if (resume.data === undefined)
    return (
      <p className={className} role="status">
        جارٍ التحقق من موضع القراءة.
      </p>
    );
  if (resume.data.state === "none")
    return (
      <p className={className} role="status">
        لا يوجد موضع قراءة محفوظ لهذا العمل.
      </p>
    );
  if (resume.data.state === "unavailable")
    return (
      <p className={className} role="status">
        موضع القراءة المحفوظ غير متاح حاليًا. اختر فصلًا منشورًا.
      </p>
    );
  return (
    <div className={className}>
      <Link
        className="button button--small"
        href={readerChapterPath(
          workSlug,
          resume.data.destination.chapterNumber,
        )}
      >
        متابعة القراءة — الفصل {resume.data.destination.chapterNumber}
      </Link>
      {resume.data.anchorStatus === "changed" ? (
        <small>تغيّر محتوى الفصل؛ ستبدأ القراءة من بدايته.</small>
      ) : null}
    </div>
  );
}
