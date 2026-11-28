import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import type { AuthUserData } from "@fury/contracts";
import {
  AxiosError,
  AxiosHeaders,
  type InternalAxiosRequestConfig,
} from "axios";
import { expect, it, vi } from "vitest";
import { AUTH_SESSION_QUERY_KEY } from "@/features/auth/hooks/auth.hooks";
import { rotateAuthGeneration } from "@/features/auth/hooks/auth.session-generation";
import { apiClient } from "@/services/api/api-client";
import {
  CommunityDiscussion,
  DiscussionDraftBoundary,
} from "./CommunityDiscussion";

vi.mock("next/navigation", () => ({
  usePathname: () => "/story/remount-work",
}));

const target = { kind: "work", workSlug: "remount-work" } as const;
const now = "2026-11-27T08:00:00.000Z";
const commentId = "b54b5e5f-6bdb-4fa5-8cce-4089e5b58df5";
const reportId = "76308737-0d03-4857-9d7b-c7bb68eb148f";
const viewer: AuthUserData = {
  user: {
    id: "f52e698b-500b-4c7b-b88b-d2a4b1f7d695",
    role: "USER",
    status: "ACTIVE",
    email: "reader@example.test",
    fullName: "Reporting Reader",
    emailVerifiedAt: now,
    createdAt: now,
    updatedAt: now,
  },
};

it("confirms the original report after remount and keeps its visible outcome through another same-Work remount", async () => {
  sessionStorage.clear();
  rotateAuthGeneration();
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  client.setQueryData(AUTH_SESSION_QUERY_KEY, viewer);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const adapter = apiClient.defaults.adapter;
  const posts: string[] = [];
  const receipts: string[] = [];
  const releaseReceipt = Promise.withResolvers<undefined>();

  function respond(config: InternalAxiosRequestConfig, data: unknown) {
    return {
      config,
      status: 200,
      statusText: "OK",
      headers: new AxiosHeaders(),
      data: {
        success: true,
        statusCode: 200,
        message: "OK",
        data,
        requestId: "request",
        timestamp: now,
        path: config.url ?? "",
      },
    };
  }

  apiClient.defaults.adapter = (config) =>
    Promise.resolve().then(async () => {
      const url = config.url ?? "";
      if (url.endsWith("/reports")) {
        const { commandId } = JSON.parse(String(config.data)) as {
          commandId: string;
        };
        posts.push(commandId);
        throw new AxiosError("Reply lost", "ERR_NETWORK", config);
      }
      if (url.startsWith("/community/me/commands/")) {
        receipts.push(url);
        await releaseReceipt.promise;
        return respond(config, {
          state: "committed",
          ack: {
            commandId: posts[0],
            operation: "fileReport",
            commentId,
            reportId,
            version: 1,
          },
        });
      }
      if (url.endsWith("/comments")) {
        const comment = {
          id: commentId,
          body: "تعليق محفوظ للمراجعة",
          authorName: "كاتب",
          createdAt: now,
          likeCount: 0,
          decoration: null,
        };
        return respond(config, {
          target: { ...target, workId: "0d3fe5eb-8fb0-4a9a-bae3-e5318f4ed62e" },
          items: url.startsWith("/community/me/")
            ? [
                {
                  ...comment,
                  version: 1,
                  isOwn: false,
                  liked: false,
                  likeVersion: 0,
                  hasActiveReport: posts.length === 1,
                },
              ]
            : [comment],
          pagination: {
            page: 1,
            limit: 25,
            total: 1,
            totalPages: 1,
            hasNextPage: false,
            hasPreviousPage: false,
          },
        });
      }
      throw new Error(`Unexpected request ${url}`);
    });

  const discussion = (key: number) => (
    <DiscussionDraftBoundary target={target}>
      <CommunityDiscussion key={key} target={target} />
    </DiscussionDraftBoundary>
  );
  try {
    const view = render(discussion(1), { wrapper });
    fireEvent.change(await screen.findByLabelText("اكتب تعليقًا على العمل"), {
      target: { value: "مسودة مستقلة للتعليق" },
    });
    fireEvent.click(await screen.findByRole("button", { name: "إبلاغ" }));
    fireEvent.change(screen.getByLabelText("سبب البلاغ"), {
      target: { value: "spam" },
    });
    fireEvent.click(screen.getByRole("button", { name: "إرسال البلاغ" }));
    await waitFor(() => {
      expect(posts).toHaveLength(1);
    });
    view.rerender(discussion(2));
    await client.invalidateQueries({ queryKey: ["community"] });
    const check = await screen.findByRole("button", {
      name: "تحقّق من حالة الإجراء",
    });
    check.focus();
    fireEvent.click(check);
    await waitFor(() => {
      expect(receipts).toHaveLength(1);
    });
    view.rerender(discussion(3));
    await act(() => {
      releaseReceipt.resolve(undefined);
      return releaseReceipt.promise;
    });
    const confirmation = await screen.findByText("أُرسل البلاغ للمراجعة.");
    await waitFor(() => expect(confirmation).toHaveFocus());
    view.rerender(discussion(4));
    expect(await screen.findByText("أُرسل البلاغ للمراجعة.")).toHaveFocus();
    expect(screen.getByLabelText("اكتب تعليقًا على العمل")).toHaveValue(
      "مسودة مستقلة للتعليق",
    );
    expect(
      screen.queryByRole("button", { name: "تحقّق من حالة الإجراء" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByLabelText("سبب البلاغ")).not.toBeInTheDocument();
    screen.getByLabelText("اكتب تعليقًا على العمل").focus();
    view.rerender(discussion(5));
    expect(await screen.findByText("أُرسل البلاغ للمراجعة.")).not.toHaveFocus();
    expect(posts).toHaveLength(1);
    expect(receipts).toEqual([`/community/me/commands/${posts[0] ?? ""}`]);
  } finally {
    if (adapter !== undefined) apiClient.defaults.adapter = adapter;
    client.clear();
  }
});
