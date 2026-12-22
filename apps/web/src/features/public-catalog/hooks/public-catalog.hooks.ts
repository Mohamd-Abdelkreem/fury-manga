"use client";

import {
  useCallback,
  useEffect,
  useEffectEvent,
  useSyncExternalStore,
} from "react";
import {
  hashKey,
  useQueryClient,
  useQuery,
  useInfiniteQuery,
} from "@tanstack/react-query";
import type {
  CatalogDetailData,
  CatalogHomeData,
  CatalogWorkListQueryInput,
  CatalogWorkListData,
  CatalogCategoryListQueryInput,
  CatalogCategoryListData,
} from "@fury/contracts";

import type { QueryClient, QueryKey } from "@tanstack/react-query";
import { SafePublicCatalogError } from "../model/public-catalog.errors";
import {
  readPublicWork,
  readPublicSecondary,
  reconcilePublicChapterAbsence,
  isPublicWorkDenied,
  publicAccessSnapshot,
  initialPublicAccessSnapshot,
  type PublicAccessSnapshot,
  subscribePublicAccess,
  isPublicDetailCurrent,
  isPublicSecondaryCurrent,
} from "./public-catalog.access";
import { homeWorkSlugs } from "../model/public-catalog.responses";
import { publicCatalogApi } from "../api/public-catalog.api";
import type {
  PublicCatalogImageKind,
  PublicListOptions,
} from "../model/public-catalog.types";
import { publicCatalogKeys } from "./public-catalog.keys";

const recoverDeniedReferences = async (
  client: QueryClient,
  slugs: readonly string[],
  signal: AbortSignal,
): Promise<void> => {
  const denied = [...new Set(slugs)].filter((slug) =>
    isPublicWorkDenied(client, slug),
  );
  await Promise.all(
    denied.map((slug) =>
      readPublicWork(
        client,
        slug,
        () => publicCatalogApi.getDetail(slug, signal),
        true,
      ),
    ),
  );
};

export const usePublicCatalogWorks = (
  query: CatalogWorkListQueryInput,
  options: PublicListOptions<
    CatalogWorkListQueryInput,
    CatalogWorkListData
  > = {},
) => {
  const client = useQueryClient();
  const key = publicCatalogKeys.works(query);
  const seed = options.seed;
  return useQuery({
    queryKey: key,
    queryFn: async ({ signal }) => {
      const data = await publicCatalogApi.listWorks(query, signal);
      await recoverDeniedReferences(
        client,
        data.items.map((work) => work.slug),
        signal,
      );
      return data;
    },
    enabled: options.enabled ?? true,
    retry: false,
    staleTime: 0,
    initialData:
      seed !== undefined &&
      hashKey(publicCatalogKeys.works(seed.query)) === hashKey(key)
        ? seed.data
        : undefined,
  });
};

export const usePublicCatalogCategories = (
  query: CatalogCategoryListQueryInput,
  options: PublicListOptions<
    CatalogCategoryListQueryInput,
    CatalogCategoryListData
  > = {},
) => {
  const key = publicCatalogKeys.categories(query);
  const seed = options.seed;
  return useQuery({
    queryKey: key,
    queryFn: ({ signal }) => publicCatalogApi.listCategories(query, signal),
    enabled: options.enabled ?? true,
    retry: false,
    staleTime: 0,
    initialData:
      seed !== undefined &&
      hashKey(publicCatalogKeys.categories(seed.query)) === hashKey(key)
        ? seed.data
        : undefined,
  });
};

export const usePublicCatalogHome = (
  options: Readonly<{ enabled?: boolean; seed?: CatalogHomeData }> = {},
) => {
  const client = useQueryClient();
  return useQuery({
    queryKey: publicCatalogKeys.home,
    queryFn: async ({ signal }) => {
      const data = await publicCatalogApi.getHome(signal);
      const slugs = homeWorkSlugs(data);
      await recoverDeniedReferences(client, slugs, signal);
      if (
        (client.getQueryState(publicCatalogKeys.home)?.dataUpdateCount ?? 0) > 0
      ) {
        const published = new Set(slugs);
        const retainedCovers = {
          predicate: ({ queryKey }: { queryKey: QueryKey }) =>
            queryKey[0] === "public-catalog" &&
            queryKey[1] === "work" &&
            typeof queryKey[2] === "string" &&
            published.has(queryKey[2]) &&
            queryKey[3] === "image" &&
            queryKey[4] === "cover-card",
        };
        await client.cancelQueries(retainedCovers);
        signal.throwIfAborted();
        void client.invalidateQueries(retainedCovers);
      }
      return data;
    },
    enabled: options.enabled ?? true,
    retry: false,
    staleTime: 0,
    structuralSharing: false,
    ...(options.seed === undefined ? {} : { initialData: options.seed }),
  });
};

export const usePublicFeaturedPages = (
  after: number | null,
  homeSnapshot: CatalogHomeData | undefined,
) => {
  const client = useQueryClient();
  const key = publicCatalogKeys.featured;
  const isCurrent = () =>
    homeSnapshot === undefined ||
    client.getQueryData(publicCatalogKeys.home) === homeSnapshot;
  const query = useInfiniteQuery({
    queryKey: key,
    // Resolve the first cursor from the fresh Home response on every refetch.
    initialPageParam: null as number | null,
    enabled: false,
    retry: false,
    gcTime: 0,
    structuralSharing: false,
    queryFn: async ({ pageParam, signal }) => {
      const cursor = pageParam ?? after;
      const page =
        cursor === null
          ? { items: [], nextAfter: null }
          : await publicCatalogApi.getFeaturedPage(cursor, signal);
      signal.throwIfAborted();
      await recoverDeniedReferences(
        client,
        page.items.map(({ slug }) => slug),
        signal,
      );
      return { page, homeSnapshot };
    },
    getNextPageParam: ({ page }) => page.nextAfter,
  });
  // Infinite refetch replays only the previously loaded depth.
  const refetchPages = () => query.refetch({ cancelRefetch: false });
  const reconcile = useEffectEvent(async (signal: AbortSignal) => {
    const state = client.getQueryState(key);
    if (
      !query.isFetching &&
      (query.data === undefined ||
        query.data.pages[0]?.homeSnapshot === homeSnapshot)
    )
      return;
    if (state?.fetchStatus !== "idle")
      await client.cancelQueries({ queryKey: key, exact: true });
    if (!signal.aborted && isCurrent() && after !== null) await refetchPages();
  });
  useEffect(() => {
    const controller = new AbortController();
    void reconcile(controller.signal);
    return () => {
      controller.abort();
    };
  }, [after, homeSnapshot]);
  const needsReconciliation =
    after !== null &&
    query.data !== undefined &&
    query.data.pages[0]?.homeSnapshot !== homeSnapshot;
  return {
    ...query,
    isCurrent,
    needsReconciliation,
    loading:
      after !== null &&
      (query.isFetching || (needsReconciliation && !query.isError)),
    isError: after !== null && query.isError,
    refetchPages,
    pages:
      after === null || needsReconciliation
        ? undefined
        : query.data?.pages.map(({ page }) => page),
  };
};

const serverAccessSnapshot = () => initialPublicAccessSnapshot;
const usePublicAccess = (
  client: QueryClient,
  slug: string,
): PublicAccessSnapshot => {
  const subscribe = useCallback(
    (listener: () => void) => subscribePublicAccess(client, slug, listener),
    [client, slug],
  );
  return useSyncExternalStore(
    subscribe,
    () => publicAccessSnapshot(client, slug),
    serverAccessSnapshot,
  );
};

const refreshPublicDetail = async (
  client: QueryClient,
  slug: string,
): Promise<CatalogDetailData> => {
  const queryKey = publicCatalogKeys.detail(slug);
  await client.cancelQueries({ queryKey, exact: true });
  return client.fetchQuery({
    queryKey,
    queryFn: async ({ signal }) => {
      const data = await readPublicWork(
        client,
        slug,
        () => publicCatalogApi.getDetail(slug, signal),
        true,
      );
      await recoverDeniedReferences(
        client,
        data.similar.map((work) => work.slug),
        signal,
      );
      return data;
    },
    staleTime: 0,
    retry: false,
    structuralSharing: false,
  });
};

export const usePublicCatalogDetail = (
  workSlug: string,
  options: Readonly<{
    enabled?: boolean;
    seed?: Readonly<{ workSlug: string; data: CatalogDetailData }>;
  }> = {},
) => {
  const client = useQueryClient();
  const key = publicCatalogKeys.detail(workSlug);
  const slug = key[2];
  const access = usePublicAccess(client, slug);
  const { denied } = access;
  const retryAccess = useCallback(
    () => refreshPublicDetail(client, slug),
    [client, slug],
  );
  const seed = options.seed;
  const initialData =
    seed !== undefined &&
    publicCatalogKeys.detail(seed.workSlug)[2] === slug &&
    access.canSeed
      ? seed.data
      : undefined;
  const query = useQuery({
    queryKey: key,
    queryFn: async ({ signal }) => {
      const data = await readPublicWork(client, slug, () =>
        publicCatalogApi.getDetail(slug, signal),
      );
      await recoverDeniedReferences(
        client,
        data.similar.map((work) => work.slug),
        signal,
      );
      return data;
    },
    enabled: (options.enabled ?? true) && !denied,
    retry: false,
    staleTime: 0,
    structuralSharing: false,
    ...(initialData === undefined ? {} : { initialData }),
  });
  if (denied)
    return {
      ...query,
      denied,
      browserDenied: access.browserDenied,
      retryAccess,
      data: undefined,
      error: new SafePublicCatalogError("NOT_FOUND", 404),
      status: "error" as const,
      isError: true,
      isSuccess: false,
      isPending: false,
    };
  if (
    query.data !== undefined &&
    !isPublicDetailCurrent(client, slug, query.data, access)
  )
    return {
      ...query,
      denied,
      browserDenied: access.browserDenied,
      retryAccess,
      data: undefined,
      isSuccess: false,
      isPending: !query.isError,
      status: query.isError ? ("error" as const) : ("pending" as const),
    };
  return { ...query, denied, browserDenied: access.browserDenied, retryAccess };
};

const usePublicSecondary = <T extends object>(
  workSlug: string,
  key: QueryKey,
  kind: "chapter" | "image",
  {
    request,
    enabled,
    homeCover = false,
  }: Readonly<{
    request: (signal: AbortSignal) => Promise<T>;
    enabled: boolean;
    homeCover?: boolean;
  }>,
) => {
  const client = useQueryClient();
  const slug = publicCatalogKeys.work(workSlug)[2];
  const access = usePublicAccess(client, slug);
  const { denied } = access;
  const query = useQuery({
    queryKey: key,
    queryFn: ({ signal }) =>
      readPublicSecondary(client, slug, kind, () => request(signal)),
    enabled: enabled && !denied,
    retry: false,
    // A parent eligibility refresh remounts consumers of an already failed child.
    retryOnMount: false,
    staleTime: homeCover ? Infinity : 0,
    structuralSharing: false,
    ...(kind === "image" ? { gcTime: 0 } : {}),
    ...(homeCover
      ? {
          refetchOnWindowFocus: false,
          refetchOnReconnect: false,
        }
      : {}),
  });
  useEffect(() => {
    if (kind !== "chapter" || !query.isError) return;
    void reconcilePublicChapterAbsence(client, slug, query.error, () =>
      refreshPublicDetail(client, slug),
    );
  }, [client, slug, kind, query.isError, query.error]);
  if (denied)
    return {
      ...query,
      denied,
      data: undefined,
      error: new SafePublicCatalogError("NOT_FOUND", 404),
      status: "error" as const,
      isError: true,
      isSuccess: false,
      isPending: false,
    };
  if (
    query.data !== undefined &&
    !isPublicSecondaryCurrent(client, slug, query.data, kind, access)
  )
    return {
      ...query,
      denied,
      data: undefined,
      isSuccess: false,
      isPending: !query.isError,
      status: query.isError ? ("error" as const) : ("pending" as const),
    };
  return { ...query, denied };
};

export const usePublicCatalogChapters = (
  slug: string,
  page = 1,
  enabled = true,
) =>
  usePublicSecondary(slug, publicCatalogKeys.chapters(slug, page), "chapter", {
    request: (signal) => publicCatalogApi.listChapters(slug, page, signal),
    enabled,
  });
export const usePublicCatalogChapter = (
  slug: string,
  number: number,
  enabled = true,
) =>
  usePublicSecondary(slug, publicCatalogKeys.chapter(slug, number), "chapter", {
    request: (signal) => publicCatalogApi.getChapter(slug, number, signal),
    enabled,
  });
export const usePublicCatalogImage = (
  slug: string,
  kind: PublicCatalogImageKind,
  enabled = true,
  homeCover = false,
) =>
  usePublicSecondary(slug, publicCatalogKeys.image(slug, kind), "image", {
    request: (signal) => publicCatalogApi.getImage(slug, kind, signal),
    enabled,
    homeCover,
  });
