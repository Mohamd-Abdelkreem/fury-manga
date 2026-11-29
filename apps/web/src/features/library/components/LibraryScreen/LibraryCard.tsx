import type { StoryStatus } from "@fury/contracts";
import {
  ArrowUpLeft,
  BookOpen,
  BookOpenText,
  BookmarkMinus,
  ImageIcon,
} from "lucide-react";
import type { Route } from "next";
import Link from "next/link";

import { Button, ButtonLink } from "@/components/ui/Button/Button";
import { PublicWorkImage } from "@/features/public-catalog/components/PublicWorkImage";
import { cn } from "@/lib/utils";

import { useLibraryAccess, useRemoveBookmark } from "../../hooks/library.hooks";
import { libraryScope } from "../../hooks/library.access";
import {
  libraryCopy,
  librarySavedDateLabel,
} from "../../model/library.presentation";
import type { LibraryCardWork, ViewMode } from "./library.types";
import styles from "./LibraryScreen.module.css";

const STATUS_LABELS: Record<StoryStatus, string> = {
  ongoing: "مستمر",
  completed: "مكتمل",
  hiatus: "متوقف مؤقتًا",
  cancelled: "ملغى",
};

type LibraryCardProps = Readonly<{
  work: LibraryCardWork;
  viewMode: ViewMode;
  onRemoved: (workId: string) => void;
}>;

export function LibraryCard({ work, viewMode, onRemoved }: LibraryCardProps) {
  const removal = useRemoveBookmark(work.workId, {
    ...(work.slug === null ? {} : { workSlug: work.slug }),
    onConfirmed: () => {
      onRemoved(work.workId);
    },
  });
  // The authority of the Work decides whether the removal may be dispatched. The
  // removal of a relation the account owns stays possible while the Work is not
  // available, but it waits while the relation of that Work is unresolved, and an
  // account that may not use the library at all owns nothing. A newer authoritative
  // answer that proved the owned relation of a Work that is not available any more
  // makes the removal possible again.
  const access = useLibraryAccess(libraryScope("work-state", work.workId));
  const canRemove =
    access.denialKind !== "account" &&
    (access.denialKind !== "relation" || access.removalEligible);
  const unavailable = work.availability === "unavailable";
  const TypeIcon =
    work.contentType === "illustrated" ? ImageIcon : BookOpenText;
  const typeLabel =
    work.contentType === "illustrated" ? "عمل مصوّر" : "عمل نصي";
  const title = work.title ?? libraryCopy.unavailableWorkLabel.label;

  return (
    <article
      className={cn(styles["card"], viewMode === "list" && styles["cardList"])}
      data-availability={work.availability}
    >
      {unavailable ? (
        <div className={styles["cover"]} aria-hidden="true" />
      ) : (
        <Link
          href={`/story/${work.slug ?? ""}` as Route}
          className={styles["cover"]}
          aria-label={`فتح تفاصيل ${title}`}
        >
          <PublicWorkImage slug={work.slug ?? ""} kind="cover-card" alt="" />
          <span className={styles["typeBadge"]}>
            <TypeIcon aria-hidden="true" />
            {typeLabel}
          </span>
        </Link>
      )}
      <div className={styles["cardBody"]}>
        <div className={styles["cardHeading"]}>
          <div className={styles["cardMetaRow"]}>
            {work.storyStatus === null ? (
              <span className={styles["status"]} data-status="unavailable">
                غير متاح حاليًا
              </span>
            ) : (
              <span className={styles["status"]} data-status={work.storyStatus}>
                {STATUS_LABELS[work.storyStatus]}
              </span>
            )}
            <span className={styles["progressTag"]}>
              {librarySavedDateLabel(work.savedAt)}
            </span>
          </div>
          <h3>
            {unavailable ? (
              title
            ) : (
              <Link href={`/story/${work.slug ?? ""}` as Route}>{title}</Link>
            )}
          </h3>
          <p className={styles["chapterInfo"]}>
            <BookOpen aria-hidden="true" />
            {work.resume.state === "available" &&
            work.resume.chapterNumber !== null ? (
              <Link
                href={
                  `/story/${work.slug ?? ""}/chapter/${String(work.resume.chapterNumber).padStart(2, "0")}` as Route
                }
              >
                {`الفصل ${String(work.resume.chapterNumber)}`}
              </Link>
            ) : work.resume.state === "unavailable" ? (
              "غير متاح حاليًا"
            ) : work.latestChapterNumber === null ? (
              "لا يوجد فصل منشور"
            ) : (
              `الفصل ${String(work.latestChapterNumber)}`
            )}
          </p>
        </div>

        <div className={styles["actions"]}>
          {unavailable ? (
            <Button variant="secondary" size="sm" disabled>
              <BookOpen aria-hidden="true" />
              القراءة غير متاحة
            </Button>
          ) : (
            <ButtonLink
              variant="secondary"
              size="sm"
              href={`/story/${work.slug ?? ""}` as Route}
            >
              <ArrowUpLeft aria-hidden="true" />
              التفاصيل
            </ButtonLink>
          )}
          <Button
            variant="danger"
            size="sm"
            aria-label={`إزالة ${title} من المكتبة`}
            disabled={removal.state.pending || !canRemove}
            onClick={() => {
              if (!canRemove) return;
              void removal.run();
            }}
          >
            <BookmarkMinus aria-hidden="true" />
            إزالة
          </Button>
          {removal.state.outcome !== null &&
          removal.state.outcome !== "confirmed" &&
          removal.state.message !== null ? (
            <p
              role={removal.state.uncertain ? "status" : "alert"}
              className={styles["chapterInfo"]}
            >
              {removal.state.message}
            </p>
          ) : null}
          {removal.state.recovery ? (
            <Button
              variant="secondary"
              size="xs"
              disabled={removal.state.pending}
              onClick={() => {
                void removal.retry();
              }}
            >
              {libraryCopy.uncertain.retry}
            </Button>
          ) : null}
        </div>
      </div>
    </article>
  );
}
