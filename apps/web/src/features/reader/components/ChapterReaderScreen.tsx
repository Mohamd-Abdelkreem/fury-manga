"use client";

import { useLayoutEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { ChevronRight, ChevronLeft, ArrowLeft } from "lucide-react";
import { Navbar } from "@/features/home/components/Navbar/Navbar";
import { Footer } from "@/features/home/components/Footer/Footer";
import { CommentsSection } from "@/features/story/components/CommentsSection/CommentsSection";
import { DiscussionDraftBoundary } from "@/features/community/components/CommunityDiscussion";
import { discardInterruptedChapterDraft } from "@/features/community/hooks/community.access";
import { FeatureState } from "@/components/ui/FeatureState/FeatureState";
import { TextChapterReader } from "@/features/text-stories/components/TextChapterReader/TextChapterReader";
import { ProtectedRoute } from "@/components/auth/protected-route";
import { ReaderSelect } from "./ReaderSelect";
import { ReaderChapterSelect } from "./ReaderChapterSelect";
import { IllustratedChapterReader } from "@/features/reader/components/IllustratedChapterReader";
import {
  restoredLocation,
  resolveTextAnchor,
  resolveIllustratedAnchor,
} from "@/features/reader/model/reader-position";
import {
  useReaderDescriptor,
  useReaderAccess,
  useReaderSession,
  useReaderEntry,
  ReaderEntryContext,
  useReaderProgress,
} from "@/features/reader/hooks/reader.hooks";
import { readerFallbackPending } from "../model/reader.presentation";
import { readerDescriptorScope } from "../model/reader.keys";
import { SafeReaderError } from "@/features/reader/api/reader.api";
import type { ReaderDescriptor, ReaderProgress } from "@fury/contracts";
import styles from "@/app/story/[id]/chapter/[chapterId]/page.module.css";

/**
 * The Chapter of the reader.
 *
 * The illustrated reader reads the protected descriptor of the requested Chapter,
 * so the pages, the title and the neighbouring Chapters are the current ones and
 * no fixture stands in for them. The chapter list of the selector is public
 * metadata of a published Work, so it comes from the public catalogue.
 */
function IllustratedChapterRoute({
  workSlug,
  descriptor,
  restoredPageIndex,
  restoredOffset,
  restoredAnchorOffset,
  saved,
  anchor,
  fallbackPending,
}: Readonly<{
  workSlug: string;
  descriptor: ReaderDescriptor;
  restoredPageIndex: number | null;
  restoredOffset: number | null;
  restoredAnchorOffset: number | null;
  saved: ReaderProgress | null;
  fallbackPending: boolean;
  anchor: "valid" | "changed" | "none";
}>) {
  const router = useRouter();
  const [readingMode, setReadingMode] = useState<"full" | "single">("full");

  const id = encodeURIComponent(workSlug);
  const chapterLabel = String(descriptor.chapterNumber).padStart(2, "0");
  const workTitle = descriptor.workTitle;
  const previousChapter = descriptor.previousChapter;
  const nextChapter = descriptor.nextChapter;

  const navigateToChapter = (num: number) => {
    router.push(`/story/${id}/chapter/${String(num).padStart(2, "0")}`);
  };

  return (
    <div className={styles["pageWrapper"]} dir="rtl">
      <div style={{ position: "relative", zIndex: 10 }}>
        {/* Navigation */}
        <Navbar />

        {/* Reader Layout Container */}
        <div className={styles["readerContainer"]}>
          {/* Breadcrumbs */}
          <div className={styles["breadcrumb"]}>
            <Link href="/" className={styles["breadcrumbLink"]}>
              الرئيسية
            </Link>
            <ChevronLeft size={14} className={styles["breadcrumbSeparator"]} />
            <Link href={`/story/${id}`} className={styles["breadcrumbLink"]}>
              {workTitle}
            </Link>
            <ChevronLeft size={14} className={styles["breadcrumbSeparator"]} />
            <span className={styles["activeBreadcrumb"]}>
              الفصل {chapterLabel}
            </span>
          </div>

          {/* Heading */}
          <div className={styles["chapterHeader"]}>
            <h1 className={styles["chapterTitle"]}>
              {workTitle} - الفصل {chapterLabel}
            </h1>
            <p className={styles["chapterSubtitle"]}>
              جميع فصول عمل <Link href={`/story/${id}`}>{workTitle}</Link>{" "}
              مترجمة احترافياً على Fury
            </p>
          </div>

          {/* Top Control Bar */}
          <div className={styles["controlBar"]}>
            <div className={styles["controlGroup"]}>
              {/* Back to story */}
              <Link href={`/story/${id}`} className={styles["backButton"]}>
                <ArrowLeft size={16} />
                <span>تفاصيل العمل</span>
              </Link>

              {/* Chapter Dropdown */}
              <ReaderChapterSelect
                workSlug={workSlug}
                chapterNumber={descriptor.chapterNumber}
              />

              {/* Reading Mode Selector */}
              <ReaderSelect
                label="الوضع:"
                value={readingMode}
                options={[
                  { label: "الفصل بالكامل", value: "full" },
                  { label: "صورة واحدة", value: "single" },
                ]}
                onChange={(val) => {
                  setReadingMode(val as "full" | "single");
                }}
              />
            </div>

            {/* Prev/Next Chapter Buttons */}
            <div className={styles["chapterNav"]}>
              <button
                onClick={() => {
                  if (previousChapter !== null)
                    navigateToChapter(previousChapter.chapterNumber);
                }}
                disabled={previousChapter === null}
                className={styles["navBtn"]}
                title="الفصل السابق"
              >
                <ChevronRight size={18} />
                <span>السابق</span>
              </button>
              <button
                onClick={() => {
                  if (nextChapter !== null)
                    navigateToChapter(nextChapter.chapterNumber);
                }}
                disabled={nextChapter === null}
                className={styles["navBtn"]}
                title="الفصل التالي"
              >
                <span>التالي</span>
                <ChevronLeft size={18} />
              </button>
            </div>
          </div>

          {/* Reader Core Area */}
          <IllustratedChapterReader
            descriptor={descriptor}
            mode={readingMode}
            restoredPageIndex={restoredPageIndex}
            restoredOffset={restoredOffset}
            restoredAnchorOffset={restoredAnchorOffset}
            anchor={anchor}
            fallbackPending={fallbackPending}
            contentToken={descriptor.contentToken}
            acknowledged={saved ?? null}
          />

          {/* Bottom Control Bar */}
          <div className={styles["controlBar"]} style={{ marginTop: "2rem" }}>
            <div className={styles["controlGroup"]}>
              <Link href={`/story/${id}`} className={styles["backButton"]}>
                <ArrowLeft size={16} />
                <span>تفاصيل العمل</span>
              </Link>

              {/* Chapter Dropdown (bottom) */}
              <ReaderChapterSelect
                workSlug={workSlug}
                chapterNumber={descriptor.chapterNumber}
              />

              {/* Reading Mode Selector (bottom) */}
              <ReaderSelect
                label="الوضع:"
                value={readingMode}
                options={[
                  { label: "الفصل بالكامل", value: "full" },
                  { label: "صورة واحدة", value: "single" },
                ]}
                onChange={(val) => {
                  setReadingMode(val as "full" | "single");
                }}
              />
            </div>

            <div className={styles["chapterNav"]}>
              <button
                onClick={() => {
                  if (previousChapter !== null)
                    navigateToChapter(previousChapter.chapterNumber);
                }}
                disabled={previousChapter === null}
                className={styles["navBtn"]}
              >
                <ChevronRight size={18} />
                <span>السابق</span>
              </button>
              <button
                onClick={() => {
                  if (nextChapter !== null)
                    navigateToChapter(nextChapter.chapterNumber);
                }}
                disabled={nextChapter === null}
                className={styles["navBtn"]}
              >
                <span>التالي</span>
                <ChevronLeft size={18} />
              </button>
            </div>
          </div>

          {/* Comments Section */}
          <div className={styles["commentsWrapper"]}>
            <CommentsSection
              target={{
                kind: "chapter",
                workSlug: descriptor.workSlug,
                chapterId: descriptor.chapterId,
              }}
            />
          </div>
        </div>

        {/* Footer */}
        <Footer />
      </div>
    </div>
  );
}

/**
 * The text reader of the requested Chapter.
 *
 * The content is the canonical document of the protected Chapter and the identity
 * is the identity of that Chapter, so the navigation and the heading describe the
 * Chapter the reader asked for.
 */
function TextChapterRoute({
  descriptor,
  anchor,
  restoredBlockIndex,
  restoredOffset,
  restoredAnchorOffset,
  saved,
  fallbackPending,
}: Readonly<{
  descriptor: ReaderDescriptor;
  anchor: "valid" | "changed" | "none";
  restoredBlockIndex: number | null;
  restoredOffset: number | null;
  restoredAnchorOffset: number | null;
  saved: ReaderProgress | null;
  fallbackPending: boolean;
}>) {
  const content = descriptor.content;
  if (content.contentType !== "text") return null;
  return (
    <div className={styles["pageWrapper"]} dir="rtl">
      <Navbar />
      <TextChapterReader
        identity={{
          workId: descriptor.workSlug,
          chapterId: descriptor.chapterId,
          workTitle: descriptor.workTitle,
          authorName: descriptor.authorName,
          chapterNumber: descriptor.chapterNumber,
          chapterTitle: descriptor.chapterTitle,
          previousChapter: descriptor.previousChapter,
          nextChapter: descriptor.nextChapter,
        }}
        textDocument={content.document}
        blocks={content.blocks}
        anchor={anchor}
        fallbackPending={fallbackPending}
        restoredBlockIndex={restoredBlockIndex}
        restoredOffset={restoredOffset}
        restoredAnchorOffset={restoredAnchorOffset}
        documentDigest={content.documentDigest}
        contentToken={descriptor.contentToken}
        acknowledged={saved ?? null}
      />
      <Footer />
    </div>
  );
}

/**
 * The protected Chapter of the reader.
 *
 * The descriptor of the requested Chapter decides what the reader shows, so the
 * illustrated and the text Chapter share one protected read and one truthful
 * failure.
 */
function ProtectedChapterRoute({
  workSlug,
  chapterNumber,
}: Readonly<{ workSlug: string; chapterNumber: number }>) {
  const client = useQueryClient();
  const descriptor = useReaderDescriptor(workSlug, chapterNumber);
  const progress = useReaderProgress(workSlug, chapterNumber);
  const access = useReaderAccess(
    readerDescriptorScope(workSlug, chapterNumber),
  );
  useLayoutEffect(() => {
    if (access.denied) discardInterruptedChapterDraft(client);
  }, [access.denied, client]);
  const id = encodeURIComponent(workSlug);

  const failure =
    descriptor.error instanceof SafeReaderError
      ? descriptor.error
      : progress.error instanceof SafeReaderError
        ? progress.error
        : null;
  const mismatchedProgress =
    descriptor.data !== undefined &&
    progress.data?.state === "saved" &&
    descriptor.data.chapterId !== progress.data.chapterId;
  const unavailable =
    failure !== null &&
    ["NOT_FOUND", "UNAUTHORIZED", "FORBIDDEN"].includes(failure.code);

  if (
    mismatchedProgress ||
    access.denied ||
    (descriptor.isError && descriptor.data === undefined) ||
    (progress.isError && progress.data === undefined)
  ) {
    return (
      <div className={styles["pageWrapper"]} dir="rtl">
        <Navbar />
        <main className={styles["readerContainer"]}>
          {unavailable || access.denied ? (
            <FeatureState
              kind="unavailable"
              title="الفصل غير موجود"
              message="هذا المعرّف لا يطابق فصلًا منشورًا في العمل."
              actionHref={`/story/${id}`}
              actionLabel="العودة إلى تفاصيل العمل"
            />
          ) : (
            <FeatureState
              kind="error"
              title="تعذّر عرض الفصل"
              message="أعد المحاولة لعرض الفصل."
              actionLabel="إعادة المحاولة"
              onRetry={() => {
                void descriptor.refetch();
                void progress.refetch();
              }}
            />
          )}
        </main>
        <Footer />
      </div>
    );
  }

  const current = descriptor.data;
  if (current === undefined || progress.data === undefined) {
    return (
      <div className={styles["pageWrapper"]} dir="rtl">
        <Navbar />
        <main className={styles["readerContainer"]}>
          <IllustratedChapterReader descriptor={null} mode="full" />
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <DiscussionDraftBoundary
      target={{
        kind: "chapter",
        workSlug: current.workSlug,
        chapterId: current.chapterId,
      }}
    >
      <ChapterReaderEntry
        key={`${current.chapterId}:${current.contentToken}`}
        workSlug={workSlug}
        current={current}
        progress={progress.data}
      />
    </DiscussionDraftBoundary>
  );
}

function ChapterReaderEntry({
  workSlug,
  current,
  progress,
}: Readonly<{
  workSlug: string;
  current: ReaderDescriptor;
  progress: ReaderProgress;
}>) {
  const [initialProgress] = useState(progress);
  const saved = initialProgress.state === "saved" ? initialProgress : null;
  const anchor =
    saved === null
      ? ("none" as const)
      : saved.anchorStatus === "valid"
        ? ("valid" as const)
        : ("changed" as const);
  const textAnchor =
    current.content.contentType === "text" && saved?.locator.kind === "text"
      ? resolveTextAnchor(
          current.content.documentDigest,
          current.content.blocks,
          saved.locator,
        )
      : null;
  const illustratedAnchor =
    current.content.contentType === "illustrated" &&
    saved?.locator.kind === "illustrated"
      ? resolveIllustratedAnchor(current.content.pages, saved.locator)
      : null;
  const restored =
    textAnchor !== null
      ? textAnchor.status === "valid"
        ? textAnchor.blockIndex
        : null
      : restoredLocation(
          current.content.contentType === "illustrated"
            ? current.content.pages
            : [],
          saved?.locator ?? null,
          saved?.anchorStatus ?? null,
        );

  const entryAnchor = textAnchor?.status ?? illustratedAnchor?.status ?? anchor;
  const acknowledgedAnchor =
    progress.state !== "saved"
      ? "none"
      : current.content.contentType === "text" &&
          progress.locator.kind === "text"
        ? resolveTextAnchor(
            current.content.documentDigest,
            current.content.blocks,
            progress.locator,
          ).status
        : current.content.contentType === "illustrated" &&
            progress.locator.kind === "illustrated"
          ? resolveIllustratedAnchor(current.content.pages, progress.locator)
              .status
          : "changed";
  const fallbackPending = readerFallbackPending(
    entryAnchor,
    initialProgress,
    progress,
    acknowledgedAnchor,
  );

  if (current.content.contentType === "text") {
    return (
      <TextChapterRoute
        descriptor={current}
        anchor={textAnchor?.status ?? anchor}
        restoredBlockIndex={restored}
        restoredOffset={saved?.locator.offset ?? null}
        restoredAnchorOffset={saved?.locator.anchorOffset ?? null}
        saved={progress}
        fallbackPending={fallbackPending}
      />
    );
  }

  return (
    <IllustratedChapterRoute
      workSlug={workSlug}
      descriptor={current}
      restoredPageIndex={restored}
      restoredOffset={saved?.locator.offset ?? null}
      restoredAnchorOffset={saved?.locator.anchorOffset ?? null}
      saved={progress}
      fallbackPending={fallbackPending}
      anchor={illustratedAnchor?.status ?? anchor}
    />
  );
}

function ChapterReadingContent() {
  const params = useParams<{ id: string; chapterId: string }>();
  const { scope } = useReaderSession();
  const entry = useReaderEntry(params.id, Number(params.chapterId));

  return (
    <ReaderEntryContext value={entry}>
      <ProtectedChapterRoute
        key={`${scope}:${params.id}:${params.chapterId}`}
        workSlug={params.id}
        chapterNumber={Number(params.chapterId)}
      />
    </ReaderEntryContext>
  );
}

export function ChapterReaderScreen() {
  return (
    <ProtectedRoute readerBootstrap>
      <ChapterReadingContent />
    </ProtectedRoute>
  );
}
