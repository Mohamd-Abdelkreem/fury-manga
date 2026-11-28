import {
  createCommentInputSchema,
  fileReportInputSchema,
  setLikeInputSchema,
} from "@fury/contracts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { AxiosHeaders } from "axios";
import type { AuthUserData } from "@fury/contracts";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { AUTH_SESSION_QUERY_KEY } from "@/features/auth/hooks/auth.hooks";
import { rotateAuthGeneration } from "@/features/auth/hooks/auth.session-generation";
import { apiClient } from "@/services/api/api-client";
import {
  publicDetailFixture,
  publicNotFoundFixture,
  publicSuccessFixture,
} from "../api/public-catalog.test-helper";
import { imageBoundary, imageResponse } from "./public-image.test-helper";
import { PublicWorkDetails } from "./PublicWorkDetails";
import { requestPublicRecoveryFocus } from "../hooks/public-catalog.access";
import { publicCatalogKeys } from "../hooks/public-catalog.keys";

vi.mock("next/navigation", () => ({
  usePathname: () => "/story/saved-work",
  useRouter: () => ({ refresh: vi.fn() }),
}));
const originalAdapter = apiClient.defaults.adapter;
const workId = "dbc9076f-973b-4bf7-aa68-18be00bbfcb2";
const authorId = "dbc9076f-973b-4bf7-aa68-18be00bbfcb3";
const discussionPage = (slug: string, visible = false) => ({
  target: { kind: "work", workSlug: slug, workId },
  items: visible
    ? [
        {
          id: authorId,
          authorName: "Reader",
          body: "Eligible Work comment",
          createdAt: "2026-11-25T04:00:00.000Z",
          likeCount: 0,
          decoration: null,
        },
      ]
    : [],
  pagination: {
    page: 1,
    limit: 25,
    total: visible ? 1 : 0,
    totalPages: visible ? 1 : 0,
    hasNextPage: false,
    hasPreviousPage: false,
  },
});
const discussionResponse = (data: unknown, path: string) => ({
  ...publicSuccessFixture(data),
  path,
});
const clients: QueryClient[] = [];
beforeEach(imageBoundary);
afterEach(() => {
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
  if (originalAdapter !== undefined)
    apiClient.defaults.adapter = originalAdapter;
  for (const client of clients.splice(0)) client.clear();
});

it.each(["manga", "novel"] as const)(
  "retains the %s chapter search across an authoritative missing-chapter parent refresh",
  async (type) => {
    const detail = publicDetailFixture();
    detail.work.type = type;
    const requests: string[] = [];
    vi.stubGlobal("fetch", (request: Request) => {
      requests.push(request.url);
      if (request.url.endsWith("/cover"))
        return Promise.resolve(imageResponse());
      if (request.url.includes("/community/")) {
        const url = new URL(request.url);
        return Promise.resolve(
          Response.json(
            discussionResponse(discussionPage(detail.work.slug), url.pathname),
          ),
        );
      }
      if (request.url.endsWith("/chapters/30"))
        return Promise.resolve(
          new Response(JSON.stringify(publicNotFoundFixture()), {
            status: 404,
          }),
        );
      return Promise.resolve(
        new Response(JSON.stringify(publicSuccessFixture(detail))),
      );
    });
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    clients.push(client);
    client.setQueryData(AUTH_SESSION_QUERY_KEY, null);
    render(
      <QueryClientProvider client={client}>
        <PublicWorkDetails
          slug="saved-work"
          seed={detail}
          serverRenderId="current"
        />
      </QueryClientProvider>,
    );
    expect(
      await screen.findByRole("region", { name: "تعليقات العمل" }),
    ).toBeVisible();
    expect(screen.queryByText("التعليقات غير متاحة بعد.")).toBeNull();
    fireEvent.change(await screen.findByLabelText("بحث عن فصل برقمه"), {
      target: { value: "30" },
    });

    expect(
      await screen.findByText("لم يتم العثور على فصل بهذا الرقم"),
    ).toBeVisible();
    expect(screen.getByLabelText("بحث عن فصل برقمه")).toHaveValue("30");
    expect(
      screen.getByRole("heading", { level: 1, name: "Saved Work" }),
    ).toBeVisible();
    await waitFor(() => {
      expect(
        requests.filter((url) => url.endsWith("/catalog/works/saved-work"))
          .length,
      ).toBeGreaterThanOrEqual(2);
    });
    expect(screen.queryByText(/فصل 1 —/)).not.toBeInTheDocument();
    expect(requests.filter((url) => url.endsWith("/chapters/30"))).toHaveLength(
      1,
    );
  },
);

it.each(
  (["manga", "novel"] as const).flatMap((type) =>
    (["createComment", "fileReport", "setLike"] as const).map((operation) => ({
      type,
      operation,
    })),
  ),
)(
  "restores eligible $type Work drafts and recovers $operation after parent transport failure and clears them on withdrawal or navigation",
  async ({ type, operation }) => {
    const filing = operation === "fileReport";
    const liking = operation === "setLike";
    const inputSchema = {
      fileReport: fileReportInputSchema,
      createComment: createCommentInputSchema,
      setLike: setLikeInputSchema,
    }[operation];
    const reportId = filing ? "987a1b47-6789-4567-8abc-123456789010" : null;
    window.history.replaceState(null, "", "/story/saved-work");
    rotateAuthGeneration();
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    clients.push(client);
    const account: AuthUserData = {
      user: {
        id: workId,
        fullName: "Reader",
        email: "reader@example.test",
        role: "USER",
        status: "ACTIVE",
        emailVerifiedAt: "2026-11-25T04:00:00.000Z",
        createdAt: "2026-11-25T04:00:00.000Z",
        updatedAt: "2026-11-25T04:00:00.000Z",
      },
    };
    client.setQueryData(AUTH_SESSION_QUERY_KEY, account);
    const detail = (slug: string) => {
      const data = publicDetailFixture(slug);
      data.work.type = type;
      return data;
    };
    let result: "success" | "failure" | "withdrawn" = "success";
    let version = 1;
    let liked = false;
    vi.stubGlobal("fetch", async (request: Request) => {
      const path = new URL(request.url).pathname;
      const community = path.includes("/community/");
      if (path.endsWith("/cover"))
        return await Promise.resolve(imageResponse());
      const slug = path.split("/").at(community ? -2 : -1);
      if (!slug) throw new Error("Expected a Work slug");
      if (community)
        return Response.json(
          discussionResponse(discussionPage(slug, true), path),
        );
      if (result === "failure")
        throw new TypeError("Catalogue connection interrupted");
      if (result === "withdrawn")
        return Response.json(publicNotFoundFixture(), { status: 404 });
      return Response.json(publicSuccessFixture(detail(slug)));
    });
    const writes: string[] = [];
    const sent = Promise.withResolvers<string>();
    const release = Promise.withResolvers<undefined>();
    const receipts: string[] = [];
    apiClient.defaults.adapter = async (request) => {
      const path = request.url ?? "";
      const slug = /\/community\/me\/works\/([^/]+)\/comments$/.exec(path)?.[1];
      if (path.startsWith("/community/") && request.method !== "get") {
        const { commandId } = inputSchema.parse(
          JSON.parse(String(request.data)),
        );
        writes.push(commandId);
        sent.resolve(commandId);
        await release.promise;
        if (liking) liked = true;
        const status = liking ? 200 : 201;
        return {
          config: request,
          status,
          statusText: "Created",
          headers: new AxiosHeaders(),
          data: {
            ...discussionResponse(
              {
                operation,
                commandId,
                commentId: authorId,
                reportId,
                version: 1,
              },
              path,
            ),
            statusCode: status,
          },
        };
      }
      if (path.includes("/me/commands/")) {
        const commandId = path.split("/").at(-1);
        if (!commandId) throw new Error("Expected a command key");
        receipts.push(commandId);
        return {
          config: request,
          status: 200,
          statusText: "OK",
          headers: new AxiosHeaders(),
          data: discussionResponse(
            {
              state: "committed",
              ack: {
                operation,
                commandId,
                commentId: authorId,
                reportId,
                version: 1,
              },
            },
            path,
          ),
        };
      }
      const page = slug === undefined ? undefined : discussionPage(slug, true);
      const data =
        page !== undefined
          ? {
              ...page,
              items: page.items.map((row) => ({
                ...row,
                version,
                isOwn: false,
                liked,
                likeCount: liked ? 1 : row.likeCount,
                likeVersion: liked ? 1 : 0,
                hasActiveReport: false,
              })),
            }
          : {};
      return await Promise.resolve({
        config: request,
        status: 200,
        statusText: "OK",
        headers: new AxiosHeaders(),
        data: discussionResponse(data, path),
      });
    };
    const tree = (slug: string, renderId = "initial") => (
      <QueryClientProvider client={client}>
        <PublicWorkDetails
          key={renderId}
          slug={slug}
          seed={detail(slug)}
          serverRenderId={renderId}
        />
      </QueryClientProvider>
    );
    const view = render(tree("saved-work"));
    const discussion = () =>
      within(screen.getByRole("region", { name: "تعليقات العمل" }));
    const fill = async () => {
      fireEvent.change(await discussion().findByRole("textbox"), {
        target: { value: "Work composer draft" },
      });
      fireEvent.click(
        await discussion().findByRole("button", { name: "إبلاغ" }),
      );
      fireEvent.change(discussion().getByLabelText("سبب البلاغ"), {
        target: { value: "spam" },
      });
      fireEvent.change(discussion().getByLabelText("وصف البلاغ"), {
        target: { value: "Work report draft" },
      });
    };
    await fill();
    result = "failure";
    await act(() =>
      client.refetchQueries({
        queryKey: publicCatalogKeys.detail("saved-work"),
      }),
    );
    await screen.findByText("تعذّر تحميل المحتوى");
    expect(screen.queryByRole("region", { name: "تعليقات العمل" })).toBeNull();
    result = "success";
    version = 2;
    fireEvent.click(screen.getByRole("button", { name: "إعادة المحاولة" }));
    await screen.findByRole("region", { name: "تعليقات العمل" });
    await waitFor(() =>
      expect(discussion().getByLabelText("وصف البلاغ")).toHaveValue(
        "Work report draft",
      ),
    );
    expect(discussion().getByLabelText("سبب البلاغ")).toHaveValue("spam");
    expect(discussion().getByDisplayValue("Work composer draft")).toBeVisible();
    expect(
      await discussion().findByRole("button", { name: "إرسال البلاغ" }),
    ).toBeDisabled();
    expect(
      discussion().getByRole("button", { name: "راجعت أحدث نسخة" }),
    ).toBeEnabled();
    view.rerender(tree("saved-work", "router-refresh"));
    await screen.findByRole("region", { name: "تعليقات العمل" });
    expect(await discussion().findByLabelText("وصف البلاغ")).toHaveValue(
      "Work report draft",
    );
    expect(discussion().getByDisplayValue("Work composer draft")).toBeVisible();
    expect(
      discussion().getByRole("button", { name: "إرسال البلاغ" }),
    ).toBeDisabled();
    if (filing) {
      fireEvent.click(
        discussion().getByRole("button", { name: "راجعت أحدث نسخة" }),
      );
    }
    const submitName = liking
      ? /إعجاب/
      : filing
        ? "إرسال البلاغ"
        : /إضافة تعليق|إرسال تعليق/;
    fireEvent.click(discussion().getByRole("button", { name: submitName }));
    const key = await sent.promise;
    view.rerender(tree("saved-work", "submission-refresh"));
    act(() => {
      release.resolve(undefined);
    });
    expect(
      await discussion().findByRole("button", {
        name: submitName,
      }),
    ).toBeDisabled();
    const recovery = await discussion().findByRole("group", {
      name: liking ? /تغيير الإعجاب/ : filing ? /إرسال البلاغ/ : "إرسال تعليق",
    });
    fireEvent.click(
      within(recovery).getByRole("button", { name: "تحقّق من حالة الإجراء" }),
    );
    expect(
      await discussion().findByText(
        liking
          ? /حُفظ تغيير الإعجاب على التعليق/
          : filing
            ? "أُرسل البلاغ للمراجعة."
            : "نُشر تعليقك.",
      ),
    ).toBeVisible();
    if (liking) {
      expect(
        discussion().getByDisplayValue("Work composer draft"),
      ).toBeVisible();
      expect(discussion().getByDisplayValue("Work report draft")).toBeVisible();
    } else if (filing) {
      expect(discussion().queryByLabelText("وصف البلاغ")).toBeNull();
      expect(
        discussion().getByDisplayValue("Work composer draft"),
      ).toBeVisible();
    } else {
      expect(discussion().getByDisplayValue("")).toBeVisible();
      expect(discussion().getByDisplayValue("Work report draft")).toBeVisible();
    }
    expect(receipts).toEqual([key]);
    result = "withdrawn";
    await act(() =>
      client.refetchQueries({
        queryKey: publicCatalogKeys.detail("saved-work"),
      }),
    );
    await screen.findByText("العمل غير موجود");
    expect(screen.queryByRole("region", { name: "تعليقات العمل" })).toBeNull();
    result = "success";
    fireEvent.click(screen.getByRole("button", { name: "إعادة المحاولة" }));
    await screen.findByRole("region", { name: "تعليقات العمل" });
    expect(await discussion().findByRole("textbox")).toHaveValue("");
    expect(discussion().queryByLabelText("وصف البلاغ")).toBeNull();
    await fill();
    view.rerender(tree("other-work", "router-refresh"));
    await waitFor(() =>
      expect(discussion().getByRole("textbox")).toHaveValue(""),
    );
    expect(discussion().queryByLabelText("وصف البلاغ")).toBeNull();
    expect(writes).toEqual([key]);
  },
);

it("keeps newer keyboard focus when the Work metadata retry completes", async () => {
  const detail = publicDetailFixture();
  vi.stubGlobal("fetch", (request: Request) => {
    if (request.url.endsWith("/cover")) return Promise.resolve(imageResponse());
    if (request.url.includes("/community/")) {
      return Promise.resolve(
        Response.json(publicSuccessFixture(discussionPage(detail.work.slug))),
      );
    }
    return Promise.resolve(Response.json(publicSuccessFixture(detail)));
  });
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  clients.push(client);
  client.setQueryData(AUTH_SESSION_QUERY_KEY, null);
  const tree = (serverRenderId: string) => (
    <QueryClientProvider client={client}>
      <PublicWorkDetails
        slug={detail.work.slug}
        seed={detail}
        serverRenderId={serverRenderId}
      />
    </QueryClientProvider>
  );
  const view = render(tree("initial"));
  const search = await screen.findByLabelText("بحث عن فصل برقمه");
  const region = screen.getByRole("region", { name: "تفاصيل العمل" });
  vi.spyOn(region, "getClientRects").mockReturnValue(
    Object.assign([new DOMRect()], { item: () => null }),
  );
  requestPublicRecoveryFocus(client, detail.work.slug, "initial");
  search.focus();
  view.rerender(tree("refresh"));
  expect(search).toHaveFocus();

  search.blur();
  requestPublicRecoveryFocus(client, detail.work.slug, "refresh");
  search.focus();
  search.blur();
  view.rerender(tree("next-refresh"));
  expect(document.body).toHaveFocus();

  requestPublicRecoveryFocus(client, detail.work.slug, "next-refresh");
  view.rerender(tree("final-refresh"));
  expect(region).toHaveFocus();
});

it("renders the public detail on the server with no personal answer", () => {
  const detail = publicDetailFixture();
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  clients.push(client);

  const html = renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <PublicWorkDetails
        slug="saved-work"
        seed={detail}
        serverRenderId="current"
      />
    </QueryClientProvider>,
  );

  expect(html).toContain("Saved Work");
  expect(html).not.toContain(">محفوظ<");
  expect(html).toContain('aria-pressed="false"');
});
