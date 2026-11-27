"use client";

import { useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Undo2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import type { LibraryListQuery } from "@fury/contracts";
import { Button } from "@/components/ui/Button/Button";
import { FeatureState } from "@/components/ui/FeatureState/FeatureState";
import { CatalogPagination } from "@/features/public-catalog/components/CatalogPagination";
import { cn } from "@/lib/utils";

import { librarySessionScope } from "../../hooks/library.access";
import {
  libraryScope,
  useLibraryAccess,
  useLibraryList,
  useSaveBookmark,
} from "../../hooks/library.hooks";
import { libraryCopy } from "../../model/library.presentation";
import { librarySelection } from "../../model/library.keys";
import type { LibrarySessionScope } from "../../model/library.state";
import { LibraryCard } from "./LibraryCard";
import { LibraryHeader } from "./LibraryHeader";
import { LibraryToolbar } from "./LibraryToolbar";
import type {
  ContentTypeFilter,
  SortOption,
  StatusFilter,
  ViewMode,
} from "./library.types";
import styles from "./LibraryScreen.module.css";

export function LibraryScreen() {
  const queryClient = useQueryClient();
  const [query, setQuery] = useState("");
  const [contentType, setContentType] = useState<ContentTypeFilter>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [sortOption, setSortOption] = useState<SortOption>("default");
  const [viewMode, setViewMode] = useState<ViewMode>("grid");
  const [page, setPage] = useState(1);
  const [removedWorkId, setRemovedWorkId] = useState<string | null>(null);
  const [removedWorkSlug, setRemovedWorkSlug] = useState<string | null>(null);
  const [removalNotice, setRemovalNotice] = useState<Readonly<{
    message: string;
    scope: LibrarySessionScope;
    workId: string;
  }> | null>(null);
  const undoRef = useRef<HTMLButtonElement | null>(null);

  const selection = useMemo<LibraryListQuery>(
    () =>
      librarySelection({
        contentType,
        status: statusFilter,
        sort: sortOption,
        page,
        ...(query.trim().length === 0 ? {} : { q: query.trim() }),
      }),
    [contentType, statusFilter, sortOption, page, query],
  );

  const list = useLibraryList(selection);
  const undo = useSaveBookmark(removedWorkId ?? "", {
    ...(removedWorkSlug === null ? {} : { workSlug: removedWorkSlug }),
    onConfirmed: () => {
      // A confirmed re-save retires the removal notice. Nothing is reinserted
      // locally: the list comes from the server.
      setRemovedWorkId(null);
      setRemovalNotice(null);
    },
  });

  // The card that started the removal is unmounted with it, so the focus moves to
  // the action that can still answer the removal.
  const resetAllFilters = () => {
    setQuery("");
    setContentType("all");
    setStatusFilter("all");
    setSortOption("default");
    setPage(1);
  };

  const applyQuery = (value: string) => {
    setQuery(value);
    setPage(1);
  };

  const access = useLibraryAccess(libraryScope("list"));
  // The undo is a write on the Work it restores, so it waits while the authority of
  // that Work is unresolved. The scope of an empty Work never carries a denial, so
  // the notice without a Work is never blocked by it.
  const undoAccess = useLibraryAccess(
    libraryScope("work-state", removedWorkId ?? ""),
  );
  const undoBlocked = undoAccess.denied;
  // The notice belongs to the session and the Work it was raised for, so it retires
  // when the session of the view changes.
  const removalMessage =
    removalNotice !== null && removalNotice.scope === access.sessionScope
      ? removalNotice.message
      : null;

  useEffect(() => {
    if (removalMessage !== null) undoRef.current?.focus();
  }, [removalMessage]);
  const data = list.data;
  if (access.denied) {
    return (
      <main className="workspace-main" id="main-content">
        <FeatureState
          kind="error"
          title={libraryCopy.error.title}
          message={libraryCopy.denied.message}
          onRetry={() => {
            void list.refetch();
          }}
          actionLabel={libraryCopy.error.retry}
        />
      </main>
    );
  }
  // The selection toolbar is built once, so a failed selection keeps it: the caller
  // can correct or reset the selection without a reload.
  const selectionToolbar = (matchingCount: number) => (
    <LibraryToolbar
      contentType={contentType}
      statusFilter={statusFilter}
      sortOption={sortOption}
      viewMode={viewMode}
      query={query}
      matchingCount={matchingCount}
      refreshState={
        // A failed selection is answered by the error state of the screen, so the
        // toolbar reports only a failed background refresh.
        data === undefined
          ? "idle"
          : list.isError
            ? "failed"
            : list.isFetching
              ? "refreshing"
              : "idle"
      }
      onRetryRefresh={() => {
        void list.refetch();
      }}
      onContentTypeChange={(value) => {
        setContentType(value);
        setPage(1);
      }}
      onStatusFilterChange={(value) => {
        setStatusFilter(value);
        setPage(1);
      }}
      onSortChange={(value) => {
        setSortOption(value);
        setPage(1);
      }}
      onViewModeChange={setViewMode}
      onQueryChange={applyQuery}
      onResetFilters={resetAllFilters}
    />
  );

  // A first failure is a failure, not a load that never ends, so the error is
  // answered before the loading state and the caller can retry it.
  if (list.isError && data === undefined) {
    return (
      <main className="workspace-main" id="main-content">
        {selectionToolbar(0)}
        <FeatureState
          kind="error"
          title={libraryCopy.error.title}
          message={libraryCopy.error.message}
          onRetry={() => {
            void list.refetch();
          }}
          actionLabel={libraryCopy.error.retry}
        />
      </main>
    );
  }
  if (data === undefined) {
    return (
      <main className="workspace-main" id="main-content">
        <FeatureState
          kind="loading"
          title={libraryCopy.loading.title}
          message={libraryCopy.loading.message}
        />
      </main>
    );
  }

  const totals = data.totals;
  // The server answers with the number of matches of the current selection and the
  // number of pages it has. A page beyond the last one is out of range, not a
  // selection without matches.
  const matchingTotal = data.total;
  const outOfRange = matchingTotal > 0 && data.page > data.totalPages;

  const items = data.items;

  return (
    <main className={cn("workspace-main", styles["main"])} id="main-content">
      <LibraryHeader totals={totals} />
      {selectionToolbar(matchingTotal)}
      {removalMessage === null ? null : (
        <div className={styles["undo"]} role="status" aria-live="polite">
          <div className={styles["undoText"]}>
            <CheckCircle2 aria-hidden="true" />
            <span>{removalMessage}</span>
          </div>
          <Button
            ref={undoRef}
            variant="secondary"
            size="sm"
            disabled={undo.state.pending || undoBlocked}
            onClick={() => {
              if (undoBlocked) return;
              void undo.run();
            }}
          >
            <Undo2 aria-hidden="true" />
            {libraryCopy.undo.label}
          </Button>
          {undo.state.message === null ? null : (
            <p className={styles["undoText"]} role="status">
              {undo.state.message}
            </p>
          )}
          {undo.state.recovery ? (
            <Button
              variant="secondary"
              size="sm"
              disabled={undo.state.pending}
              onClick={() => {
                void undo.retry();
              }}
            >
              {libraryCopy.uncertain.retry}
            </Button>
          ) : null}
        </div>
      )}
      {totals.bookmarkCount === 0 ? (
        <FeatureState
          kind="empty"
          title={libraryCopy.empty.title}
          message={libraryCopy.empty.message}
          actionHref="/discover"
          actionLabel={libraryCopy.empty.action}
        />
      ) : outOfRange ? (
        <FeatureState
          kind="unavailable"
          title={libraryCopy.outOfRange.title}
          message={libraryCopy.outOfRange.message}
          onRetry={() => {
            setPage(1);
          }}
          actionLabel={libraryCopy.outOfRange.action}
        />
      ) : items.length === 0 ? (
        <FeatureState
          kind="filtered-empty"
          title={libraryCopy.filteredEmpty.title}
          message={libraryCopy.filteredEmpty.message}
          onRetry={resetAllFilters}
          actionLabel={libraryCopy.filteredEmpty.action}
        />
      ) : (
        <section
          className={
            viewMode === "list" ? styles["listContainer"] : styles["grid"]
          }
          aria-label="الأعمال المحفوظة"
        >
          {items.map((work) => (
            <LibraryCard
              key={work.workId}
              work={work}
              viewMode={viewMode}
              onRemoved={(removedWorkId: string) => {
                setRemovalNotice({
                  message: libraryCopy.removed.message,
                  scope: librarySessionScope(queryClient),
                  workId: removedWorkId,
                });
                setRemovedWorkId(work.workId);
                setRemovedWorkSlug(work.slug);
              }}
            />
          ))}
        </section>
      )}
      <CatalogPagination
        page={data.page}
        totalPages={data.totalPages}
        label="صفحات المحفوظات"
        onPageChange={(nextPage) => {
          setPage(nextPage);
        }}
      />
    </main>
  );
}
