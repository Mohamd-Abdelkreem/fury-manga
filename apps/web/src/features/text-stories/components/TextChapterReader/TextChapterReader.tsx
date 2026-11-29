"use client";

import {
  DEFAULT_READER_PREFERENCES,
  READER_PREFERENCES_KEY,
  readReaderPreferences,
  type ReaderPreferences,
} from "@/features/reader/model/reader.preferences";

import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Minus,
  Plus,
  RotateCcw,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, useCallback } from "react";

import { ReaderChapterSelect } from "@/features/reader/components/ReaderChapterSelect";
import { ReaderSaveFeedback } from "@/features/reader/components/ReaderSaveFeedback";
import { FeatureState } from "@/components/ui/FeatureState/FeatureState";
import { StructuredTextContent } from "@/features/content/components/StructuredTextContent";
import type { ReaderProgress, StructuredTextDocument } from "@fury/contracts";
import {
  type TextReaderObservation,
  useTextReaderPosition,
} from "@/features/reader/hooks/use-text-reader-position";
import { useReaderProgress } from "@/features/reader/hooks/use-reader-progress";
import { useReaderVisit } from "@/features/reader/hooks/reader.hooks";
import { textMovement } from "@/features/reader/model/reader-progress";
import {
  restoredScrollOffset,
  type TextBlockDescriptor,
} from "@/features/reader/model/reader-position";
import { TextDiscussion } from "../TextDiscussion/TextDiscussion";
import styles from "./TextChapterReader.module.css";

/**
 * The scroll offset of the restored block and the offset the reader is at.
 *
 * The rule of the place is in the position model, and this is the browser part of
 * it: the reader moves to the acknowledged relative place inside the block.
 */
const scrollToBlock = (
  region: HTMLElement | null,
  index: number,
  offset: number,
  anchorOffset: number | null,
): number => {
  const element = region?.children.item(index);
  if (!(element instanceof HTMLElement)) return window.scrollY;
  const box = element.getBoundingClientRect();
  window.scrollTo({
    top: restoredScrollOffset({
      top: box.top + window.scrollY,
      height: box.height,
      offset,
      anchorOffset,
      viewportHeight: window.innerHeight,
    }),
    behavior: "instant",
  });
  return window.scrollY;
};

/**
 * The protected identity of the Chapter.
 *
 * It is the identity of the Chapter the reader asked for, so the navigation and
 * the heading describe that Chapter and not another one.
 */
export type TextChapterIdentity = Readonly<{
  workId: string;
  chapterId: string;
  workTitle: string;
  authorName: string | null;
  chapterNumber: number;
  chapterTitle: string;
  previousChapter: Readonly<{ chapterNumber: number; title: string }> | null;
  nextChapter: Readonly<{ chapterNumber: number; title: string }> | null;
}>;

type TextChapterReaderProps = Readonly<{
  identity: TextChapterIdentity;
  /** The canonical document of the Chapter. */
  textDocument: StructuredTextDocument;
  /** The digests of the canonical blocks, as the server issued them. */
  blocks: readonly TextBlockDescriptor[];
  /** The state of the acknowledged position of this Chapter. */
  anchor: "valid" | "changed" | "none";
  fallbackPending?: boolean;
  /** The canonical block the reader returns to, or null when it starts at the beginning. */
  restoredBlockIndex: number | null;
  /** The relative place inside the restored block. */
  restoredOffset: number | null;
  restoredAnchorOffset?: number | null;
  /** The digest of the canonical document. */
  documentDigest: string;
  /** The content token of the protected Chapter. */
  contentToken: string | null;
  /** The acknowledged progress of the Chapter, as the server reported it. */
  acknowledged: ReaderProgress | null;
  viewState?: "loading" | "populated" | "error" | "unavailable";
}>;

export function TextChapterReader({
  identity,
  textDocument,
  blocks,
  anchor,
  fallbackPending = false,
  restoredBlockIndex,
  restoredOffset,
  restoredAnchorOffset = null,
  documentDigest,
  contentToken,
  acknowledged,
  viewState = "populated",
}: TextChapterReaderProps) {
  const [renderState, setRenderState] = useState(viewState);
  const [preferences, setPreferences] = useState<ReaderPreferences>(
    DEFAULT_READER_PREFERENCES,
  );
  const [preferencesReady, setPreferencesReady] = useState(false);
  const [region, setRegion] = useState<HTMLElement | null>(null);
  const { previousChapter, nextChapter } = identity;
  const [positioning, setPositioning] = useState(true);
  const save = useReaderProgress({
    workSlug: identity.workId,
    chapterNumber: identity.chapterNumber,
    contentToken,
    acknowledged,
  });
  const { observe } = save;
  const onObservation = useCallback(
    (observation: TextReaderObservation) => {
      if (renderState !== "populated" || !observation.qualifies) return;
      const movement = textMovement(
        documentDigest,
        blocks,
        observation.position,
      );
      if (movement !== null) observe(movement, observation.cause);
    },
    [renderState, documentDigest, blocks, observe],
  );
  const programmaticScroll = useRef<number | null>(null);
  const preserveFeedbackPosition = useCallback((delta: number) => {
    programmaticScroll.current = window.scrollY + delta;
    window.scrollTo({ top: programmaticScroll.current, behavior: "instant" });
  }, []);
  const isProgrammaticScroll = useCallback(() => {
    const target = programmaticScroll.current;
    if (target === null) return false;
    if (Math.abs(window.scrollY - target) <= 1) return true;
    programmaticScroll.current = null;
    return false;
  }, []);
  const { position, settled } = useTextReaderPosition({
    blocks,
    region,
    anchor,
    positioning,
    onObservation,
    isProgrammaticScroll,
    flush: save.flush,
  });
  const displayed = renderState === "populated" && position !== null;
  useReaderVisit({
    workSlug: identity.workId,
    chapterNumber: identity.chapterNumber,
    displayed,
  });
  const entryPositioned = useRef(false);
  useEffect(() => {
    if (entryPositioned.current || region === null || !settled) return;
    const frame = window.requestAnimationFrame(() => {
      programmaticScroll.current = scrollToBlock(
        region,
        restoredBlockIndex ?? 0,
        restoredBlockIndex === null ? 0 : (restoredOffset ?? 0),
        restoredBlockIndex === null ? null : restoredAnchorOffset,
      );
      entryPositioned.current = true;
      setPositioning(false);
    });
    return () => {
      window.cancelAnimationFrame(frame);
    };
  }, [
    region,
    restoredBlockIndex,
    restoredOffset,
    restoredAnchorOffset,
    settled,
  ]);
  const progress = Math.round(position?.percentage ?? 0);
  // The completion is a fact of the acknowledged progress, so it is claimed only
  // after the server acknowledged it and it is retained until then.
  const completed =
    acknowledged !== null &&
    acknowledged.state === "saved" &&
    acknowledged.completedAt !== null;

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setPreferences(
        readReaderPreferences(
          window.localStorage.getItem(READER_PREFERENCES_KEY),
        ),
      );
      setPreferencesReady(true);
    }, 0);
    return () => {
      window.clearTimeout(timeout);
    };
  }, []);

  useEffect(() => {
    if (!preferencesReady) return;
    window.localStorage.setItem(
      READER_PREFERENCES_KEY,
      JSON.stringify(preferences),
    );
  }, [preferences, preferencesReady]);

  if (renderState === "loading") {
    return (
      <main className={styles["stateMain"]}>
        <FeatureState
          kind="loading"
          title="جارٍ تجهيز الفصل"
          message="ننسق النص بإعدادات القراءة المحفوظة لديك."
        />
      </main>
    );
  }

  if (renderState === "error") {
    return (
      <main className={styles["stateMain"]}>
        <FeatureState
          kind="error"
          title="تعذّر عرض الفصل"
          message="تعذّر عرض الفصل. أعد المحاولة بعد قليل."
          onRetry={() => {
            setRenderState("populated");
          }}
          actionLabel="إعادة المحاولة"
        />
      </main>
    );
  }

  if (renderState === "unavailable") {
    return (
      <main className={styles["stateMain"]}>
        <FeatureState
          kind="unavailable"
          title="الفصل غير متاح حاليًا"
          message="يمكنك العودة إلى تفاصيل العمل ومراجعة حالته."
          actionHref={`/story/${identity.workId}`}
          actionLabel="العودة إلى العمل"
        />
      </main>
    );
  }

  return (
    <main className={styles["main"]} id="main-content">
      <nav className={styles["breadcrumb"]} aria-label="مسار القراءة">
        <Link href="/">الرئيسية</Link>
        <span aria-hidden="true">/</span>
        <Link href="/stories">الأعمال النصية</Link>
        <span aria-hidden="true">/</span>
        <Link href={`/story/${identity.workId}`}>{identity.workTitle}</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">الفصل {identity.chapterNumber}</span>
      </nav>

      <header className={styles["header"]}>
        <p className="eyebrow">{identity.workTitle}</p>
        <h1>
          الفصل {identity.chapterNumber}: {identity.chapterTitle}
        </h1>
        {identity.authorName === null ? null : (
          <p>بقلم {identity.authorName}</p>
        )}
      </header>

      <div className={styles["progressWrap"]}>
        <label htmlFor="chapter-progress">تقدم القراءة: {progress}%</label>
        <progress id="chapter-progress" max="100" value={progress}>
          {progress}%
        </progress>
        <small>عند بلوغ 75% يُحفظ إكمال القراءة في حسابك.</small>
      </div>

      <section className={styles["controls"]} aria-label="إعدادات قارئ النص">
        <div className={styles["settingGroup"]}>
          <span>حجم الخط</span>
          <button
            type="button"
            aria-label="تصغير حجم الخط"
            disabled={preferences.fontSize <= 16}
            onClick={() => {
              setPreferences((current) => ({
                ...current,
                fontSize: Math.max(16, current.fontSize - 1),
              }));
            }}
          >
            <Minus aria-hidden="true" />
          </button>
          <bdi>{preferences.fontSize}px</bdi>
          <button
            type="button"
            aria-label="تكبير حجم الخط"
            disabled={preferences.fontSize >= 26}
            onClick={() => {
              setPreferences((current) => ({
                ...current,
                fontSize: Math.min(26, current.fontSize + 1),
              }));
            }}
          >
            <Plus aria-hidden="true" />
          </button>
        </div>
        <label className={styles["lineHeight"]}>
          تباعد السطور
          <select
            value={preferences.lineHeight}
            onChange={(event) => {
              setPreferences((current) => ({
                ...current,
                lineHeight: Number(event.target.value),
              }));
            }}
          >
            <option value="1.7">مريح</option>
            <option value="2">واسع</option>
            <option value="2.3">أوسع</option>
          </select>
        </label>
        <button
          type="button"
          className={styles["reset"]}
          onClick={() => {
            setPreferences(DEFAULT_READER_PREFERENCES);
          }}
        >
          <RotateCcw aria-hidden="true" />
          الإعدادات الافتراضية
        </button>
      </section>

      <section className={styles["chapterNav"]} aria-label="التنقل بين الفصول">
        {previousChapter === null ? (
          <span aria-disabled="true">
            <ArrowRight aria-hidden="true" /> السابق
          </span>
        ) : (
          <Link
            href={`/story/${identity.workId}/chapter/${String(previousChapter.chapterNumber).padStart(2, "0")}`}
          >
            <ArrowRight aria-hidden="true" /> السابق:{" "}
            {previousChapter.chapterNumber}
          </Link>
        )}
        <ReaderChapterSelect
          workSlug={identity.workId}
          chapterNumber={identity.chapterNumber}
          native
        />
        {nextChapter === null ? (
          <span aria-disabled="true">
            التالي <ArrowLeft aria-hidden="true" />
          </span>
        ) : (
          <Link
            href={`/story/${identity.workId}/chapter/${String(nextChapter.chapterNumber).padStart(2, "0")}`}
          >
            التالي: {nextChapter.chapterNumber} <ArrowLeft aria-hidden="true" />
          </Link>
        )}
      </section>

      {textDocument.blocks.length === 0 ? (
        <FeatureState
          kind="empty"
          title="هذا الفصل بلا محتوى"
          message="لا يوجد نص منشور داخل هذا الفصل حاليًا."
          actionHref={`/story/${identity.workId}`}
          actionLabel="العودة إلى العمل"
        />
      ) : (
        <article
          className={styles["article"]}
          ref={setRegion}
          style={{
            fontSize: `${String(preferences.fontSize)}px`,
            lineHeight: preferences.lineHeight,
          }}
        >
          <StructuredTextContent document={textDocument} />
          <div className={styles["endMarker"]}>
            <BookOpen aria-hidden="true" />
            نهاية الفصل
          </div>
        </article>
      )}

      <ReaderSaveFeedback
        state={save.state}
        onLayoutShift={preserveFeedbackPosition}
        completed={completed}
        changedAnchor={
          fallbackPending ||
          (acknowledged?.state === "saved" &&
            acknowledged.anchorStatus === "changed")
        }
        className={styles["completion"]}
        reconcile={save.reconcile}
        retry={save.retry}
      />

      <div className={styles["backLink"]}>
        <Link
          className="button button--ghost"
          href={`/story/${identity.workId}`}
        >
          العودة إلى تفاصيل العمل
        </Link>
      </div>

      <TextDiscussion
        target={{
          kind: "chapter",
          workSlug: identity.workId,
          chapterId: identity.chapterId,
        }}
      />
    </main>
  );
}
