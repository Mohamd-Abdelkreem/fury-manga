"use client";

import { useLayoutEffect, useRef, useState } from "react";

import { useAdminMediaUpload } from "./media.hooks";
import {
  pausesChapterUploads,
  uploadChapterPage,
  type ChapterPageFailure,
} from "./chapter-page-upload";

const MAX_CONCURRENT_UPLOADS = 2;

type QueuedUpload = Readonly<{
  status: "queued";
  attemptId: string | null;
  mode: "retry" | "verify";
}>;

type PageState =
  | QueuedUpload
  | ChapterPageFailure
  | Readonly<{ status: "uploading" | "skipped" }>
  | Readonly<{ status: "accepted"; assetId: string }>;

type UploadEntry = {
  name: string;
  file: File | null;
  state: PageState;
};

type ActiveBatch = {
  actorId: string;
  controller: AbortController;
  entries: UploadEntry[];
  running: number;
  pauseCode: string | null;
};

type BatchView = {
  actorId: string;
  rows: ReadonlyArray<Pick<UploadEntry, "name" | "state">>;
  pauseCode: string | null;
};

type BatchOptions = Readonly<{
  onComplete: (assetIds: string[]) => void;
  onActiveChange: (active: boolean) => void;
}>;

export function useChapterPageUpload({
  onComplete,
  onActiveChange,
}: BatchOptions) {
  const { actorId, execute } = useAdminMediaUpload("chapter_page");
  const current = useRef<ActiveBatch | null>(null);
  const [view, setView] = useState<BatchView | null>(null);

  useLayoutEffect(
    () => () => {
      const batch = current.current;
      if (batch === null) return;
      current.current = null;
      batch.controller.abort();
      onActiveChange(false);
    },
    [actorId, onActiveChange],
  );

  function complete(batch: ActiveBatch) {
    current.current = null;
    batch.controller.abort();
    const assets = batch.entries.flatMap(({ state }) =>
      state.status === "accepted" ? [state.assetId] : [],
    );
    setView(null);
    if (assets.length > 0) onComplete(assets);
    onActiveChange(false);
  }

  async function runEntry(
    batch: ActiveBatch,
    entry: UploadEntry,
    queued: QueuedUpload,
  ) {
    const file = entry.file;
    if (file === null) return;
    batch.running++;
    entry.state = { status: "uploading" };
    const outcome = await uploadChapterPage({
      file,
      attemptId: queued.attemptId ?? crypto.randomUUID(),
      mode: queued.mode,
      signal: batch.controller.signal,
      upload: (attemptId, selected, signal) =>
        execute(attemptId, { file: selected, signal }),
    });
    if (current.current !== batch) return;
    batch.running--;
    entry.state = outcome;
    if (outcome.status === "accepted" || outcome.next === "replace")
      entry.file = null;
    if (outcome.status === "failed" && pausesChapterUploads(outcome.code))
      batch.pauseCode = outcome.code;
    schedule(batch);
  }

  function schedule(batch: ActiveBatch) {
    for (const entry of batch.entries) {
      if (batch.pauseCode !== null || batch.running >= MAX_CONCURRENT_UPLOADS)
        break;
      if (entry.state.status === "queued")
        void runEntry(batch, entry, entry.state);
    }
    if (
      batch.entries.every(
        ({ state }) =>
          state.status === "accepted" || state.status === "skipped",
      )
    ) {
      complete(batch);
      return;
    }
    setView({
      actorId: batch.actorId,
      rows: batch.entries.map(({ name, state }) => ({ name, state })),
      pauseCode: batch.pauseCode,
    });
  }

  function start(files: File[]) {
    if (actorId === null || current.current !== null || files.length === 0)
      return;
    const batch: ActiveBatch = {
      actorId,
      controller: new AbortController(),
      entries: files.map((file) => ({
        name: file.name,
        file,
        state: { status: "queued", attemptId: null, mode: "retry" },
      })),
      running: 0,
      pauseCode: null,
    };
    current.current = batch;
    onActiveChange(true);
    schedule(batch);
  }

  function retry(index: number, replacement?: File) {
    const batch = current.current;
    const entry = batch?.entries[index];
    if (!batch || batch.pauseCode !== null || entry?.state.status !== "failed")
      return;
    const failure = entry.state;
    if (replacement !== undefined && failure.next === "replace") {
      entry.file = replacement;
      entry.name = replacement.name;
      entry.state = { status: "queued", attemptId: null, mode: "retry" };
    } else if (failure.next !== "replace" && entry.file !== null) {
      entry.state = {
        status: "queued",
        attemptId: failure.attemptId,
        mode: failure.next,
      };
    } else return;
    schedule(batch);
  }

  function skip(index: number) {
    const batch = current.current;
    const entry = batch?.entries[index];
    if (!batch || entry?.state.status !== "failed") return;
    entry.file = null;
    entry.state = { status: "skipped" };
    schedule(batch);
  }

  function resume() {
    const batch = current.current;
    if (
      !batch ||
      batch.pauseCode !== "RATE_LIMIT_EXCEEDED" ||
      batch.running > 0
    )
      return;
    batch.pauseCode = null;
    for (const entry of batch.entries) {
      const failure = entry.state;
      if (failure.status === "failed" && failure.code === "RATE_LIMIT_EXCEEDED")
        entry.state = {
          status: "queued",
          attemptId: failure.attemptId,
          mode: failure.next === "verify" ? "verify" : "retry",
        };
    }
    schedule(batch);
  }

  function cancel() {
    const batch = current.current;
    if (batch !== null) complete(batch);
  }

  return {
    available: actorId !== null,
    batch: view?.actorId === actorId ? view : null,
    start,
    retry,
    skip,
    resume,
    cancel,
  };
}
