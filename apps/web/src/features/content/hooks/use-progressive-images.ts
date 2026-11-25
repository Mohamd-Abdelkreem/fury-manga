"use client";

import { useEffect, useMemo, useRef, useSyncExternalStore } from "react";

import { useQueryClient, type QueryClient } from "@tanstack/react-query";

import { useReducedMotion } from "@/shared/hooks/use-reduced-motion";

import type {
  IllustratedPage,
  ImageReadingMode,
} from "../model/progressive-images";
import {
  createProgressiveImageResources,
  classifyMediaImageFailure,
  type ProgressiveImageFailureClassifier,
  type PageImageResource,
} from "./progressive-image-resources";

const createViewerDrain = () => {
  let pending = Promise.resolve();
  let consumers = 0;
  return {
    pending: () => pending,
    mount: () => {
      consumers += 1;
    },
    retire: (next: Promise<void>) => {
      consumers -= 1;
      pending = next;
    },
    idle: (settled: Promise<void>) => consumers === 0 && pending === settled,
  };
};
type ViewerDrain = ReturnType<typeof createViewerDrain>;
const viewerDrains = new WeakMap<QueryClient, Map<string, ViewerDrain>>();
const viewerDrain = (client: QueryClient, key: string): ViewerDrain => {
  let viewers = viewerDrains.get(client);
  if (viewers === undefined) {
    viewers = new Map();
    viewerDrains.set(client, viewers);
  }
  let drain = viewers.get(key);
  if (drain === undefined) {
    drain = createViewerDrain();
    viewers.set(key, drain);
  }
  return drain;
};

const noImages: ReadonlyMap<string, PageImageResource> = new Map();

const connectionInfo = () =>
  "connection" in navigator &&
  typeof navigator.connection === "object" &&
  navigator.connection !== null
    ? navigator.connection
    : undefined;
const constrainedConnection = () => {
  const connection = connectionInfo();
  return (
    connection !== undefined &&
    (("saveData" in connection && connection.saveData === true) ||
      ("effectiveType" in connection &&
        ["slow-2g", "2g", "3g"].includes(String(connection.effectiveType))))
  );
};
const subscribeConnection = (listener: () => void) => {
  const connection = connectionInfo();
  if (!(connection instanceof EventTarget)) return () => {};
  connection.addEventListener("change", listener);
  return () => {
    connection.removeEventListener("change", listener);
  };
};

export type ProgressiveImageBytes = Readonly<{
  blob: Blob;
  width: number;
  height: number;
}>;

export type ProgressiveImageReader = (
  page: IllustratedPage,
  signal: AbortSignal,
) => Promise<ProgressiveImageBytes>;

export type ProgressiveImagesOptions = Readonly<{
  /**
   * The ordered pages of the Chapter. The identity of this array belongs to the
   * owner, so the caller keeps it stable while the same pages are shown.
   */
  pages: readonly IllustratedPage[];
  /**
   * The transport of the reader. It keeps its identity while the same transport
   * applies, because the owner is rebuilt when it changes.
   */
  read: ProgressiveImageReader;
  classifyFailure?: ProgressiveImageFailureClassifier;
  /**
   * The identity of the owner. It changes whenever the authority or the target of
   * the reader changes, so the resources of a former owner are released.
   */
  ownerKey: string;
  /** Stable logical viewer across actor/content generations and remounts. */
  viewerKey?: string;
  /** The useful page the reader is at. */
  position: number;
  mode: ImageReadingMode;
  /** Whether the reader may read at all. */
  enabled: boolean;
}>;

export type ProgressiveImages = Readonly<{
  resources: ReadonlyMap<string, PageImageResource>;
  retry: (assetId: string) => void;
  failedDisplay: (assetId: string, url: string) => void;
}>;

/**
 * The resource effects of a progressive image reader.
 *
 * The effects here are independent of transport, authority and account: they own
 * the private resources of one viewer, the motion and connection policy, the
 * useful position and the teardown. The transport is supplied by the caller, so
 * the administrator preview and the private reader share one lifecycle without
 * sharing an authority.
 */
export const useProgressiveImages = (
  options: ProgressiveImagesOptions,
): ProgressiveImages => {
  const client = useQueryClient();
  const viewerKey = options.viewerKey ?? options.ownerKey;
  const drain = useMemo(
    () => viewerDrain(client, viewerKey),
    [client, viewerKey],
  );
  const reduced = useReducedMotion();
  const constrained = useSyncExternalStore(
    subscribeConnection,
    constrainedConnection,
    () => true,
  );
  const owner = useMemo(
    () => ({
      identity: options.ownerKey,
      ...createProgressiveImageResources(options.pages, options.read, reduced, {
        constrained: true,
        classifyFailure: options.classifyFailure ?? classifyMediaImageFailure,
      }),
    }),
    [
      options.ownerKey,
      options.pages,
      options.read,
      options.classifyFailure,
      reduced,
    ],
  );
  const resources = useSyncExternalStore(
    owner.subscribe,
    owner.getSnapshot,
    () => noImages,
  );
  useEffect(() => {
    owner.setPosition(options.position, options.mode);
  }, [owner, options.position, options.mode]);
  useEffect(() => {
    owner.setConstrained(constrained);
  }, [owner, constrained]);
  const localDrain = useRef(Promise.resolve());
  useEffect(() => {
    let retired = false;
    drain.mount();
    const previous = Promise.all([drain.pending(), localDrain.current]);
    if (options.enabled)
      void previous.then(() => {
        if (!retired) owner.activate();
      });
    return () => {
      retired = true;
      owner.dispose();
      const pending = Promise.all([previous, owner.whenSettled()]).then(
        () => undefined,
      );
      drain.retire(pending);
      localDrain.current = pending;
      void pending.then(() => {
        if (drain.idle(pending)) viewerDrains.get(client)?.delete(viewerKey);
      });
    };
  }, [owner, options.enabled, drain, client, viewerKey]);
  return {
    resources: options.enabled ? resources : noImages,
    retry: owner.retry,
    failedDisplay: owner.failedDisplay,
  };
};
