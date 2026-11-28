import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { AuthUserData, GiftDesignDto } from "@fury/contracts";
import {
  AxiosError,
  AxiosHeaders,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from "axios";
import type { ReactNode } from "react";
import { AUTH_SESSION_QUERY_KEY } from "@/features/auth/hooks/auth.hooks";
import { rotateAuthGeneration } from "@/features/auth/hooks/auth.session-generation";
import { apiClient } from "@/services/api/api-client";

export const now = "2026-11-27T12:45:00.000Z";
export const admin: AuthUserData = {
  user: {
    id: "749cfe02-4b87-495e-b3f6-e9762c80ab3f",
    role: "ADMIN",
    fullName: "First Admin",
    email: "first-admin@example.test",
    status: "ACTIVE",
    emailVerifiedAt: now,
    createdAt: now,
    updatedAt: now,
  },
};
export const frame: GiftDesignDto = {
  id: "fee8ea6a-2c13-494a-b0dc-c7b9d790b196",
  name: "حلقة محفوظة",
  description: "حلقة ذهبية محفوظة",
  status: "active",
  type: "avatar_frame",
  mediaAssetId: "07d19d6c-2a59-40e3-9fbe-236102aaca31",
  accentColor: "#ff4747",
  tone: null,
  version: 0,
  createdAt: now,
  updatedAt: now,
  recipientCount: 0,
};
export const reader = {
  id: "6e447f3b-6ff9-4ddb-b775-f0493ec6a163",
  name: "قارئ موثّق",
  email: "reader@example.test",
  status: "active",
  role: "user",
  statusVersion: 0,
  joinedAt: now,
  lastActiveAt: null,
  giftsCount: 0,
};
export const readerDetail = {
  ...reader,
  bookmarks: [],
  readingProgress: [],
  ownedGifts: [],
  moderationNotes: [],
  statusHistory: [],
  discussionHistory: [],
  totals: {
    bookmarks: 0,
    readingProgress: 0,
    ownedGifts: 0,
    moderationNotes: 0,
    statusHistory: 0,
    discussionHistory: 0,
  },
};

export const paging = (total: number, limit = 8, page = 1) => ({
  total,
  limit,
  page,
  totalPages: Math.ceil(total / limit),
  hasNextPage: page * limit < total,
  hasPreviousPage: page > 1,
});
export const giftPage = (items: GiftDesignDto[]) => ({
  items,
  pagination: paging(items.length, 24),
  counts: {
    frames: items.filter(({ type }) => type === "avatar_frame").length,
    decorations: items.filter(({ type }) => type === "comment_decoration")
      .length,
    activeGrants: 0,
  },
});
export const overview = (name = admin.user.fullName) => ({
  actor: { id: admin.user.id, name, email: admin.user.email, role: "admin" },
  metrics: {
    publishedWorks: 0,
    draftWorks: 0,
    publishedChapters: 0,
    activeUsers: 1,
    openReports: 0,
    unreadMessages: 0,
  },
  trending: {
    items: [],
    windowStart: "2026-11-20T12:45:00.000Z",
    windowEnd: now,
  },
  activity: [],
});

export type RequestConfig = InternalAxiosRequestConfig;
export function wire(config: RequestConfig, data: unknown, status = 200) {
  return {
    config,
    status,
    statusText: "OK",
    headers: new AxiosHeaders(),
    data: {
      success: true,
      statusCode: status,
      message: "OK",
      timestamp: now,
      requestId: "request",
      path: config.url ?? "/",
      data,
    },
  };
}

export function rejected(config: RequestConfig, status: number, code: string) {
  const response = wire(config, undefined, status);
  return new AxiosError(code, "ERR_BAD_REQUEST", config, undefined, {
    ...response,
    data: { ...response.data, success: false, code },
  });
}

const originalAdapter = apiClient.defaults.adapter;
export function restoreAdminAdapter() {
  if (originalAdapter !== undefined)
    apiClient.defaults.adapter = originalAdapter;
}

export function adminHarness(account: AuthUserData | null = admin) {
  sessionStorage.clear();
  rotateAuthGeneration();
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, retryDelay: 0 } },
  });
  client.setQueryData(AUTH_SESSION_QUERY_KEY, account);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { client, wrapper };
}

export const supportItem = {
  id: "2bf01bb0-560e-4218-a7d3-b809a7b47d64",
  name: "مرسل الرسالة",
  email: "sender@example.test",
  kind: "contact",
  status: "unread",
  sender: "visitor",
  version: 0,
  createdAt: now,
  subject: "رسالة محفوظة للمراجعة",
  message: "هذه رسالة محفوظة في صندوق رسائل الإدارة.",
};

export const supportDetail = {
  ...supportItem,
  status: "open",
  userId: null,
  internalNote: null,
  archivedFrom: null,
  replyMailto: "mailto:sender@example.test?subject=Re%3A%20Support",
  updatedAt: now,
};

export function mockAdminTransport(
  handle: (
    config: RequestConfig,
  ) => AxiosResponse<unknown> | Promise<AxiosResponse<unknown>>,
) {
  apiClient.defaults.adapter = (config) =>
    Promise.resolve().then(() => handle(config));
}
