import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type MockInstance,
} from "vitest";

import { mediaApi } from "@/features/media/api/media.api";

import type { IllustratedPage } from "../model/progressive-images";
import {
  useProgressiveImages,
  type ProgressiveImageBytes,
  type ProgressiveImageReader,
} from "./use-progressive-images";
import { useProgressiveChapterImages } from "./use-progressive-chapter-images";

const mocks = vi.hoisted(() => ({
  useSession: vi.fn(),
}));

vi.mock("@/features/auth/hooks/auth.hooks", () => ({
  useSession: mocks.useSession,
}));

const pages: readonly IllustratedPage[] = Array.from(
  { length: 30 },
  (_, index) => ({
    assetId: `page-${String(index)}`,
    width: 600,
    height: 800,
    byteLength: 4,
  }),
);

const imageBytes = (): ProgressiveImageBytes => ({
  blob: new Blob(["page"], { type: "image/png" }),
  width: 600,
  height: 800,
});

type Pending = {
  signal: AbortSignal;
  resolve: (value: ProgressiveImageBytes) => void;
};

const harness = () => {
  const requested: string[] = [];
  const pending = new Map<string, Pending>();
  const read: ProgressiveImageReader = (page, signal) => {
    requested.push(page.assetId);
    return new Promise<ProgressiveImageBytes>((resolve) => {
      pending.set(page.assetId, { signal, resolve });
    });
  };
  const finish = (assetId: string): Promise<void> => {
    const request = pending.get(assetId);
    pending.delete(assetId);
    request?.resolve(imageBytes());
    return Promise.resolve();
  };
  return { requested, pending, read, finish };
};

const createClient = (): QueryClient =>
  new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });

const withClient = (client: QueryClient) => {
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return Wrapper;
};

let live: Set<string>;
let revoked: Map<string, number>;
let sequence: number;
let readContent: MockInstance<typeof mediaApi.readContent>;

beforeEach(() => {
  live = new Set();
  revoked = new Map();
  sequence = 0;
  vi.stubGlobal(
    "matchMedia",
    vi.fn().mockReturnValue({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }),
  );
  vi.spyOn(URL, "createObjectURL").mockImplementation(() => {
    const url = `blob:page-${String(sequence++)}`;
    live.add(url);
    return url;
  });
  vi.spyOn(URL, "revokeObjectURL").mockImplementation((url) => {
    live.delete(url);
    revoked.set(url, (revoked.get(url) ?? 0) + 1);
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("shared progressive image effects", () => {
  it("prioritizes the visible page, deduplicates repeated positions and bounds the background work", async () => {
    const { requested, pending, read, finish } = harness();
    const { result, rerender } = renderHook(
      ({ position }: { position: number }) =>
        useProgressiveImages({
          pages,
          read,
          ownerKey: "chapter-1",
          position,
          mode: "continuous",
          enabled: true,
        }),
      { initialProps: { position: 0 }, wrapper: withClient(createClient()) },
    );

    await waitFor(() => {
      expect(requested).toEqual(["page-0"]);
    });
    await finish("page-0");
    await waitFor(() => {
      expect(result.current.resources.get("page-0")?.phase).toBe("ready");
    });
    await waitFor(() => {
      expect(pending.size).toBe(2);
    });
    const settled = requested.length;

    for (let event = 0; event < 20; event++) rerender({ position: 0 });
    expect(requested).toHaveLength(settled);
    expect(requested).not.toContain("page-29");
    expect(requested.length).toBeLessThanOrEqual(10);
  });

  it("keeps an obsolete slot occupied until its transfer settles", async () => {
    const { requested, pending, read, finish } = harness();
    const { rerender } = renderHook(
      ({ position }: { position: number }) =>
        useProgressiveImages({
          pages,
          read,
          ownerKey: "chapter-1",
          position,
          mode: "continuous",
          enabled: true,
        }),
      { initialProps: { position: 0 }, wrapper: withClient(createClient()) },
    );
    await waitFor(() => {
      expect(requested).toEqual(["page-0"]);
    });
    await finish("page-0");
    await waitFor(() => {
      expect(pending.size).toBe(2);
    });
    const obsoleteIds = [...pending.keys()];
    const obsolete = [...pending.values()];

    rerender({ position: 24 });
    await waitFor(() => {
      expect(obsolete.every((request) => request.signal.aborted)).toBe(true);
    });
    expect(pending.has("page-24")).toBe(false);

    for (const assetId of obsoleteIds) await finish(assetId);
    await waitFor(() => {
      expect(pending.has("page-24")).toBe(true);
    });
  });

  it("drains retired-owner transfers before activating a replacement", async () => {
    const { requested, pending, read, finish } = harness();
    const { rerender, unmount } = renderHook(
      ({ identity }: { identity: string }) =>
        useProgressiveImages({
          pages,
          read,
          ownerKey: identity,
          position: 0,
          mode: "continuous",
          enabled: true,
        }),
      {
        initialProps: { identity: "first" },
        wrapper: withClient(createClient()),
      },
    );
    await waitFor(() => {
      expect(requested).toEqual(["page-0"]);
    });
    await finish("page-0");
    await waitFor(() => {
      expect(pending.size).toBe(2);
    });
    const oldIds = [...pending.keys()];
    const oldRequests = [...pending.values()];
    const before = requested.length;
    rerender({ identity: "second" });
    await waitFor(() => {
      expect(oldRequests.every((request) => request.signal.aborted)).toBe(true);
    });
    expect(requested).toHaveLength(before);
    await finish(oldIds[0] ?? "");
    expect(requested).toHaveLength(before);
    await finish(oldIds[1] ?? "");
    await waitFor(() => {
      expect(requested).toHaveLength(before + 1);
    });
    unmount();
    for (const id of [...pending.keys()]) await finish(id);
    await waitFor(() => {
      expect(live.size).toBe(0);
    });
  });

  it.each([false, true])(
    "holds viewer reservations through a real remount (constrained=%s)",
    async (constrained) => {
      const connection = Object.assign(new EventTarget(), {
        saveData: constrained,
      });
      Object.defineProperty(navigator, "connection", {
        configurable: true,
        value: connection,
      });
      const client = createClient();
      const { requested, pending, read, finish } = harness();
      const renderViewer = (identity: string, viewerKey = "reader") =>
        renderHook(
          () =>
            useProgressiveImages({
              pages,
              read,
              ownerKey: identity,
              viewerKey,
              position: 0,
              mode: "continuous",
              enabled: true,
            }),
          { wrapper: withClient(client) },
        );
      const first = renderViewer("actor-a");
      await waitFor(() => {
        expect(requested).toHaveLength(1);
      });
      const retired = [...pending.keys()];
      first.unmount();
      const next = renderViewer("actor-b");
      await act(async () => {
        await Promise.resolve();
      });
      expect(requested).toHaveLength(1);
      for (const id of retired) await finish(id);
      await waitFor(() => {
        expect(requested).toHaveLength(2);
      });
      next.unmount();
      for (const id of [...pending.keys()]) await finish(id);
      await waitFor(() => {
        expect(live.size).toBe(0);
      });
      Reflect.deleteProperty(navigator, "connection");
    },
  );

  it("releases every temporary URL exactly once", async () => {
    const { requested, read, finish } = harness();
    const { result, unmount } = renderHook(
      () =>
        useProgressiveImages({
          pages,
          read,
          ownerKey: "chapter-1",
          position: 0,
          mode: "continuous",
          enabled: true,
        }),
      { wrapper: withClient(createClient()) },
    );
    await waitFor(() => {
      expect(requested).toEqual(["page-0"]);
    });
    await finish("page-0");
    await waitFor(() => {
      expect(result.current.resources.get("page-0")?.url).toBeDefined();
    });
    expect(live.size).toBe(1);

    unmount();
    await waitFor(() => {
      expect(live.size).toBe(0);
    });
    for (const count of revoked.values()) expect(count).toBe(1);
  });
});

describe("administrator preview adapter", () => {
  const adminAccount = {
    user: {
      id: "1b3d904e-a46c-4dd8-9cb7-d0767546ea95",
      fullName: "Administrator",
      email: "admin@example.com",
      role: "ADMIN" as const,
      status: "ACTIVE" as const,
      emailVerifiedAt: "2026-08-18T00:00:00.000Z",
      createdAt: "2026-08-18T00:00:00.000Z",
      updatedAt: "2026-08-18T00:00:00.000Z",
    },
  };

  it("reads nothing without an administrator actor", async () => {
    mocks.useSession.mockReturnValue({
      data: {
        user: { ...adminAccount.user, role: "USER" },
      },
      error: null,
      isPending: false,
      isFetched: true,
      isError: false,
    });
    readContent = vi
      .spyOn(mediaApi, "readContent")
      .mockResolvedValue(new Blob(["page"], { type: "image/png" }));

    const { result } = renderHook(
      () => useProgressiveChapterImages(pages, "preview", 0),
      { wrapper: withClient(createClient()) },
    );

    await waitFor(() => {
      expect(result.current.available).toBe(false);
    });
    expect(readContent).not.toHaveBeenCalled();
  });

  it("reads through the media transport for an administrator actor", async () => {
    mocks.useSession.mockReturnValue({
      data: adminAccount,
      error: null,
      isPending: false,
      isFetched: true,
      isError: false,
    });
    readContent = vi
      .spyOn(mediaApi, "readContent")
      .mockResolvedValue(new Blob([new Uint8Array(4)], { type: "image/png" }));

    const { result } = renderHook(
      () => useProgressiveChapterImages(pages, "preview", 0),
      { wrapper: withClient(createClient()) },
    );

    await waitFor(() => {
      expect(result.current.resources.get("page-0")?.phase).toBe("ready");
    });
    expect(readContent).toHaveBeenCalledWith("page-0", expect.anything());
  });

  it("holds administrator preview slots through draft/saved and Chapter remounts", async () => {
    mocks.useSession.mockReturnValue({
      data: adminAccount,
      error: null,
      isPending: false,
      isFetched: true,
      isError: false,
    });
    const pending: { signal: AbortSignal; finish: () => void }[] = [];
    readContent = vi.spyOn(mediaApi, "readContent").mockImplementation(
      (_id, signal) =>
        new Promise((resolve) => {
          if (signal === undefined) throw new Error("Missing preview signal");
          pending.push({
            signal,
            finish: () => {
              resolve(new Blob(["page"], { type: "image/png" }));
            },
          });
        }),
    );
    const client = createClient();
    const mount = (scope: string) =>
      renderHook(() => useProgressiveChapterImages(pages, scope, 0), {
        wrapper: withClient(client),
      });
    const first = mount("chapter-a:draft");
    await waitFor(() => {
      expect(pending).toHaveLength(1);
    });
    pending[0]?.finish();
    await waitFor(() => {
      expect(pending).toHaveLength(3);
    });
    first.unmount();
    const second = mount("chapter-b:saved");
    await act(async () => {
      await Promise.resolve();
    });
    expect(pending).toHaveLength(3);
    expect(pending.slice(1).every((request) => request.signal.aborted)).toBe(
      true,
    );
    pending[1]?.finish();
    await act(async () => {
      await Promise.resolve();
    });
    expect(pending).toHaveLength(3);
    pending[2]?.finish();
    await waitFor(() => {
      expect(pending).toHaveLength(4);
    });
    second.unmount();
    pending[3]?.finish();
    await waitFor(() => {
      expect(live.size).toBe(0);
    });
  });

  it("releases the former actor's cached media when the actor changes", async () => {
    const client = createClient();
    mocks.useSession.mockReturnValue({
      data: adminAccount,
      error: null,
      isPending: false,
      isFetched: true,
      isError: false,
    });
    readContent = vi
      .spyOn(mediaApi, "readContent")
      .mockResolvedValue(new Blob([new Uint8Array(4)], { type: "image/png" }));
    client.setQueryData(["media", "asset", adminAccount.user.id, "page-0"], {
      width: 600,
      height: 800,
      byteLength: 4,
    });

    const { rerender } = renderHook(
      () => useProgressiveChapterImages(pages, "preview", 0),
      { wrapper: withClient(client) },
    );
    await waitFor(() => {
      expect(readContent).toHaveBeenCalled();
    });

    mocks.useSession.mockReturnValue({
      data: { user: { ...adminAccount.user, id: "second-administrator" } },
      error: null,
      isPending: false,
      isFetched: true,
      isError: false,
    });
    rerender();

    await waitFor(() => {
      expect(
        client.getQueryData(["media", "asset", adminAccount.user.id, "page-0"]),
      ).toBeUndefined();
    });
  });
});
