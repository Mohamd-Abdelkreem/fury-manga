"use client";

import {
  useInfiniteQuery,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import type { NotificationEntry } from "@fury/contracts";

import { subscribeToAuthGeneration } from "@/features/auth/hooks/auth.session-generation";
import {
  personalScopeIsCurrent,
  personalScopeKey,
  usePersonalScope,
} from "@/features/auth/hooks/use-personal-scope";

import { notificationApi } from "../api/notifications.api";

const date = new Intl.DateTimeFormat("ar-EG", {
  dateStyle: "short",
  timeStyle: "short",
});

function notificationText(notice: NotificationEntry): string {
  const message =
    notice.source === "gift_grant" &&
    !notice.message.includes(notice.gift.label)
      ? `${notice.message} ${notice.gift.label}`
      : notice.message;
  if (notice.source === "gift_grant")
    return notice.gift.available
      ? message
      : `${message} (الهدية غير متاحة حاليًا)`;
  return notice.destination === null
    ? `${message} (الفصل غير متاح حاليًا)`
    : message;
}

export function useNotifications(open: boolean) {
  const client = useQueryClient();
  const scope = usePersonalScope();
  const owner = personalScopeKey(scope);
  const pathname = usePathname();
  const [failedOwner, setFailedOwner] = useState<string | null>(null);
  const listKey = ["notifications", owner, "list"] as const;
  const countKey = ["notifications", owner, "count"] as const;
  const count = useQuery({
    queryKey: countKey,
    queryFn: ({ signal }) => notificationApi.count(signal),
    enabled: scope !== null,
    retry: false,
    staleTime: 15_000,
  });
  const list = useInfiniteQuery({
    queryKey: listKey,
    queryFn: ({ pageParam, signal }) => notificationApi.list(pageParam, signal),
    initialPageParam: 1,
    getNextPageParam: ({ pagination }) =>
      pagination.hasNextPage ? pagination.page + 1 : undefined,
    enabled: scope !== null && open,
    retry: false,
    staleTime: 15_000,
  });
  const firstPage = list.data?.pages[0];
  const rows = new Map<string, NotificationEntry>();
  for (const page of list.data?.pages ?? []) {
    for (const item of page.items) {
      if (!rows.has(item.id)) rows.set(item.id, item);
    }
  }

  useEffect(() => {
    if (owner === "anonymous") return;
    void client.invalidateQueries(
      { queryKey: ["notifications", owner, "count"] },
      { cancelRefetch: false },
    );
    if (open)
      void client.invalidateQueries(
        { queryKey: ["notifications", owner, "list"] },
        { cancelRefetch: false },
      );
  }, [client, owner, pathname, open]);

  const mutate = async (
    command: (signal: AbortSignal) => Promise<{ unreadCount: number }>,
  ) => {
    if (!scope || !personalScopeIsCurrent(client, scope)) return false;
    const controller = new AbortController();
    const unsubscribe = subscribeToAuthGeneration(() => {
      controller.abort();
    });
    const current = () =>
      !controller.signal.aborted && personalScopeIsCurrent(client, scope);
    setFailedOwner(null);
    try {
      await command(controller.signal);
      if (!current()) return false;
      // Refresh both queries to cover any notice arriving during this write.
      await Promise.all([
        client.invalidateQueries({ queryKey: ["notifications", owner] }),
        client.invalidateQueries({ queryKey: ["library", "summary"] }),
      ]);
      return current();
    } catch {
      if (current()) {
        setFailedOwner(owner);
        await client.invalidateQueries({ queryKey: ["notifications", owner] });
      }
      return false;
    } finally {
      unsubscribe();
    }
  };

  return {
    unreadCount: count.data?.unreadCount ?? firstPage?.unreadCount,
    items:
      scope === null
        ? []
        : Array.from(rows.values(), (notice) => ({
            id: notice.id,
            typeLabel:
              notice.source === "gift_grant" ? "هدية جديدة" : "فصل جديد",
            text: notificationText(notice),
            time: date.format(new Date(notice.createdAt)),
            href: notice.destination,
            thumbnail:
              notice.source === "gift_grant" && notice.gift.thumbnail
                ? `${notice.gift.thumbnail}?density=${typeof window !== "undefined" && window.devicePixelRatio > 1 ? "2" : "1"}`
                : null,
            unread: notice.readAt === null,
          })),
    failed:
      scope !== null &&
      (failedOwner === owner || count.isError || list.isError),
    pending: scope !== null && list.isPending,
    markOne: (id: string) =>
      mutate((signal) => notificationApi.markOne(id, signal)),
    markAll: () => {
      const cutoff = firstPage?.cutoff;
      return cutoff === undefined
        ? Promise.resolve(false)
        : mutate((signal) => notificationApi.markAll(cutoff, signal));
    },
    hasCutoff: firstPage?.cutoff !== undefined,
    loadMore: (element: HTMLDivElement) => {
      if (
        list.hasNextPage &&
        !list.isFetching &&
        element.scrollHeight - element.scrollTop - element.clientHeight < 40
      )
        void list.fetchNextPage();
    },
  };
}
