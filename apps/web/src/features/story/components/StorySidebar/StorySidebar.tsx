"use client";
import { BookOpenText, Bookmark, Palette, Star } from "lucide-react";
import { useEffect, useRef } from "react";
import type { CatalogWorkDetail } from "@fury/contracts";
import { PublicWorkImage } from "@/features/public-catalog/components/PublicWorkImage";
import {
  storyStatusLabels,
  workTypeLabels,
} from "@/features/public-catalog/model/public-catalog.presentation";
import {
  libraryScope,
  useLibraryAccess,
  usePublicRatingSummary,
  useRemoveBookmark,
  useSaveBookmark,
  useSetRating,
  useWorkLibraryStateBySlug,
} from "@/features/library/hooks/library.hooks";
import { libraryCopy } from "@/features/library/model/library.presentation";
import {
  isLibraryRated,
  isLibrarySaved,
} from "@/features/library/model/library.state";
import styles from "./StorySidebar.module.css";

const RATING_SCORES = [1, 2, 3, 4, 5] as const;

type LibraryFocusTarget = Readonly<{
  control: "save" | "rating";
  score: number | null;
}>;

export function StorySidebar({
  work,
  hasDiscussion = false,
}: Readonly<{ work: CatalogWorkDetail; hasDiscussion?: boolean }>) {
  const isText = work.type === "novel" || work.type === "text-story";
  // The public catalog deliberately exposes no Work identity, so the owner's stable
  // Work ID is resolved through the library's own slug state.
  const state = useWorkLibraryStateBySlug(work.slug);
  const workId = state.data?.workId ?? "";
  const aggregate = usePublicRatingSummary(work.slug);
  const save = useSaveBookmark(workId, { workSlug: work.slug });
  const remove = useRemoveBookmark(workId, { workSlug: work.slug });
  const rate = useSetRating(workId, { workSlug: work.slug });
  const saveButtonRef = useRef<HTMLButtonElement | null>(null);
  const ratingGroupRef = useRef<HTMLFieldSetElement | null>(null);
  const focusTargetRef = useRef<LibraryFocusTarget | null>(null);

  const access = useLibraryAccess(libraryScope("work-state", work.slug));
  const saved = state.data !== undefined && isLibrarySaved(state.data);
  const ownScore =
    state.data !== undefined && isLibraryRated(state.data)
      ? (state.data.rating?.score ?? null)
      : null;

  // A control is disabled while its command runs, and the browser moves the focus off
  // a disabled element. The control that started the command takes the focus back
  // once the command settles, so a keyboard user keeps their place.
  useEffect(() => {
    const target = focusTargetRef.current;
    if (target === null) return;
    if (save.state.pending || remove.state.pending || rate.state.pending)
      return;
    focusTargetRef.current = null;
    if (target.control === "save") {
      saveButtonRef.current?.focus();
      return;
    }
    const group = ratingGroupRef.current;
    if (group === null) return;
    const selected =
      group.querySelector<HTMLInputElement>("input:checked") ??
      (target.score === null
        ? null
        : group.querySelector<HTMLInputElement>(
            `input[value="${String(target.score)}"]`,
          ));
    selected?.focus();
  }, [
    save.state.pending,
    remove.state.pending,
    rate.state.pending,
    ownScore,
    saved,
  ]);

  const fields = [
    ["الحالة", storyStatusLabels[work.storyStatus]],
    ["النوع", workTypeLabels[work.type]],
    [
      "تاريخ النشر",
      new Intl.DateTimeFormat("ar", {
        dateStyle: "medium",
        timeZone: "UTC",
      }).format(new Date(work.publishedAt)),
    ],
    ["المؤلف", work.author],
    ...(work.artist === null ? [] : [["الرسام", work.artist]]),
  ];

  // The current read decides what the caller may do. An account denial blocks every
  // personal action, a Work that is no longer available blocks the creation of a
  // new relation but not the removal of one the caller already owns, and an
  // unknown stable identity never grants the creation of a relation.
  // The current operation keeps its own outcome. The three commands belong to the
  // same Work, so the shared guard lets only one of them run at a time and the
  // generation names the operation that ran last. Only that outcome is rendered, so
  // a later failure is never hidden by an earlier one.
  //
  // The recovery action belongs to the operation that owns the outcome, so a lost
  // rating is recovered by the rating and not by the save, which would reconcile the
  // domains of another operation.
  const commandOutcomes = [
    { domain: "bookmark", state: save.state, retry: save.retry },
    { domain: "bookmark", state: remove.state, retry: remove.retry },
    { domain: "rating", state: rate.state, retry: rate.retry },
  ]
    .filter(({ state }) => state.message !== null)
    .filter(({ domain, state }) => state.change === domain)
    .sort((left, right) => right.state.generation - left.state.generation)
    .slice(0, 1);
  const readFailed = state.isError;
  const aggregateFailed = aggregate.isError;
  const accountDenied = access.denialKind === "account";
  // A changed relation blocks a contrary write until a newer matching eligible
  // authoritative read reconciles it. The removal of a relation that the account owns
  // becomes possible again when such an answer proved that owned relation of a Work
  // that is not available any more.
  const relationDenied = access.denialKind === "relation";
  const workUnavailable =
    access.denialKind === "public-parent" ||
    state.data?.availability === "unavailable";
  const canCreate =
    state.data?.availability === "available" &&
    !accountDenied &&
    !relationDenied &&
    !workUnavailable &&
    !readFailed;
  // The removal waits while the relation of the Work is unresolved, so it never
  // works on a state that the server already changed.
  const canRemove =
    saved &&
    !accountDenied &&
    (!relationDenied || access.removalEligible) &&
    !readFailed;
  const canToggle = saved ? canRemove : canCreate;

  const toggleSaved = () => {
    if (saved) {
      // The removal of an owned relation stays possible while the Work is not
      // available, but an account that may not use the library at all owns
      // nothing, so the handler checks the authority before it dispatches.
      if (!canRemove) return;
      focusTargetRef.current = { control: "save", score: null };
      void remove.run();
      return;
    }
    // The authority is rechecked in the handler, so a stale control cannot create a
    // relation for a Work that is no longer available.
    if (!canCreate) return;
    focusTargetRef.current = { control: "save", score: null };
    void save.run();
  };

  return (
    <aside className={styles["sidebar"]}>
      <div className={styles["coverWrapper"]}>
        <PublicWorkImage
          loading="eager"
          slug={work.slug}
          alt={work.title}
          className={styles["coverImg"]}
        />
        <span className={styles["coloredBadge"]}>
          {isText ? (
            <BookOpenText
              aria-hidden="true"
              style={{ width: 13, height: 13 }}
            />
          ) : (
            <Palette aria-hidden="true" style={{ width: 13, height: 13 }} />
          )}
          {workTypeLabels[work.type]}
        </span>
      </div>
      <button
        ref={saveButtonRef}
        type="button"
        className={
          saved
            ? `${styles["bookmarkBtn"]} ${styles["active"]}`
            : styles["bookmarkBtn"]
        }
        disabled={
          !canToggle ||
          workId === "" ||
          save.state.pending ||
          remove.state.pending
        }
        aria-pressed={saved}
        onClick={toggleSaved}
      >
        <Bookmark
          aria-hidden="true"
          style={{ width: 14, height: 14 }}
          fill={saved ? "currentColor" : "none"}
        />
        <span>{saved ? "محفوظ" : "احفظ في المكتبة"}</span>
      </button>
      {readFailed ? (
        <>
          <p className={styles["followers"]} role="status">
            {libraryCopy.backgroundFailure.message}
          </p>
          <button
            type="button"
            className={styles["retryBtn"]}
            onClick={() => {
              void state.refetch();
            }}
          >
            {libraryCopy.error.retry}
          </button>
        </>
      ) : null}
      {aggregateFailed ? (
        <>
          <p className={styles["followers"]} role="status">
            {libraryCopy.backgroundFailure.message}
          </p>
          <button
            type="button"
            className={styles["retryBtn"]}
            onClick={() => {
              void aggregate.refetch();
            }}
          >
            {libraryCopy.error.retry}
          </button>
        </>
      ) : null}
      {commandOutcomes.map(({ state: outcome, retry }) => (
        <div key={outcome.generation}>
          <p
            className={styles["followers"]}
            role={outcome.uncertain ? "status" : "alert"}
          >
            {outcome.message}
          </p>
          {outcome.recovery ? (
            <button
              type="button"
              className={styles["retryBtn"]}
              onClick={() => {
                void retry();
              }}
            >
              {libraryCopy.uncertain.retry}
            </button>
          ) : null}
        </div>
      ))}
      <div className={styles["ratingBox"]}>
        <fieldset ref={ratingGroupRef} className={styles["ratingStars"]}>
          <legend className="sr-only">تقييمك لهذا العمل</legend>
          {RATING_SCORES.map((score) => {
            const active = ownScore !== null && ownScore >= score;
            return (
              <label
                key={score}
                className={
                  active
                    ? `${styles["ratingStarBtn"]} ${styles["ratingStarActive"]}`
                    : styles["ratingStarBtn"]
                }
              >
                <input
                  type="radio"
                  className="sr-only"
                  name={`work-rating-${work.slug}`}
                  value={score}
                  checked={ownScore === score}
                  disabled={!canCreate || workId === "" || rate.state.pending}
                  onChange={() => {
                    if (!canCreate) return;
                    focusTargetRef.current = { control: "rating", score };
                    void rate.run(score);
                  }}
                  aria-label={`${String(score)} من 5`}
                />
                <Star
                  aria-hidden="true"
                  style={{ width: 13, height: 13 }}
                  fill={active ? "currentColor" : "none"}
                />
              </label>
            );
          })}
        </fieldset>
        <span
          className={
            aggregate.data !== undefined &&
            aggregate.data.aggregate.average === null
              ? `${styles["ratingValue"]} ${styles["ratingEmpty"]}`
              : styles["ratingValue"]
          }
        >
          {aggregate.data === undefined
            ? "—"
            : aggregate.data.aggregate.average === null
              ? "لا توجد تقييمات"
              : aggregate.data.aggregate.average.toFixed(1)}
        </span>
      </div>
      {hasDiscussion ? null : (
        <p className={styles["followers"]}>التعليقات غير متاحة بعد.</p>
      )}
      <div className={styles["infoList"]}>
        {fields.map(([label, value]) => (
          <div className={styles["infoItem"]} key={label}>
            <span className={styles["label"]}>{label}</span>
            <span className={styles["value"]} dir="auto">
              {value}
            </span>
          </div>
        ))}
      </div>
    </aside>
  );
}
