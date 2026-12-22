import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { AxiosError, AxiosHeaders } from "axios";
import type { InternalAxiosRequestConfig } from "axios";
import { afterEach, expect, it, vi } from "vitest";

import {
  adminHarness,
  mockAdminTransport,
  now,
  rejected,
  restoreAdminAdapter,
  wire,
} from "@/features/admin/test/admin-transport";
import { ChapterPageBatchUpload } from "./ChapterPageBatchUpload";

afterEach(restoreAdminAdapter);

const assetId = (position: number): string =>
  `00000000-0000-4000-8000-${String(position).padStart(12, "0")}`;

function accepted(config: InternalAxiosRequestConfig, position: number) {
  const id = assetId(position);
  return wire(
    config,
    {
      id,
      mediaClass: "chapter_page",
      status: "available",
      contentType: "image/png",
      byteLength: 4,
      width: 720,
      height: 1080,
      contentPath: `/api/v1/media/assets/${id}/content`,
      createdAt: now,
    },
    201,
  );
}

function selection(config: InternalAxiosRequestConfig): string {
  expect(config.method).toBe("post");
  expect(config.url).toBe("/media/assets");
  const body: unknown = config.data;
  const file = body instanceof FormData ? body.get("file") : undefined;
  if (!(file instanceof File)) throw new Error("Missing uploaded image");
  return file.name;
}

function pick(...names: string[]) {
  const files = names.map(
    (name) => new File(["image"], name, { type: "image/png" }),
  );
  fireEvent.change(screen.getByLabelText("رفع صور جديدة للفصل"), {
    target: { files },
  });
}

function mount(pageCount = 8) {
  const { wrapper } = adminHarness();
  const complete = vi.fn<(assets: string[]) => void>();
  const active = vi.fn<(active: boolean) => void>();
  render(
    <ChapterPageBatchUpload
      pageCount={pageCount}
      disabled={false}
      onComplete={complete}
      onActiveChange={active}
    />,
    { wrapper },
  );
  return { complete, active };
}

it.each([
  { pageCount: 0, limit: 300 },
  { pageCount: 498, limit: 2 },
])(
  "allows up to $limit images with $pageCount pages already in the chapter",
  async ({ pageCount, limit }) => {
    let uploaded = 0;
    mockAdminTransport((config) => accepted(config, ++uploaded));
    const { complete, active } = mount(pageCount);
    const names = Array.from(
      { length: limit },
      (_, index) => `${String(index + 1)}.png`,
    );
    pick(...names, "extra.png");
    expect(screen.getByRole("alert")).toHaveTextContent(
      `يمكنك رفع ${String(limit)} صورة`,
    );
    expect(active).not.toHaveBeenCalled();
    pick(...names);
    await waitFor(() => {
      expect(complete).toHaveBeenCalledWith(
        names.map((_, index) => assetId(index + 1)),
      );
    });
    expect(uploaded).toBe(limit);
  },
);

it("continues past a failed middle image with at most two uploads and retries it in its original position", async () => {
  const first = Promise.withResolvers<undefined>();
  const attempts = new Map<string, string[]>();
  let inFlight = 0;
  let peak = 0;
  mockAdminTransport(async (config) => {
    const name = selection(config);
    const keys = attempts.get(name) ?? [];
    keys.push(String(AxiosHeaders.from(config.headers).get("Idempotency-Key")));
    attempts.set(name, keys);
    inFlight++;
    peak = Math.max(peak, inFlight);
    try {
      if (name === "1.png") await first.promise;
      if (name === "2.png" && keys.length <= 2)
        throw rejected(config, 503, "MEDIA_PROCESSING_BUSY");
      return accepted(config, Number(name[0]));
    } finally {
      inFlight--;
    }
  });
  const { complete, active } = mount();
  pick("1.png", "2.png", "3.png", "4.png", "5.png");
  const retry = await screen.findByRole("button", {
    name: "إعادة محاولة الصورة 10",
  });
  await waitFor(() => {
    expect([...attempts.keys()]).toEqual([
      "1.png",
      "2.png",
      "3.png",
      "4.png",
      "5.png",
    ]);
  });
  expect(peak).toBe(2);
  const rows = within(
    screen.getByRole("list", { name: "حالة صور الدفعة" }),
  ).getAllByRole("listitem");
  expect(rows[1]).toHaveTextContent("صورة 10 2.png");
  expect(rows[4]).toHaveTextContent("اكتمل الرفع");
  expect(complete).not.toHaveBeenCalled();
  expect(active.mock.lastCall).toEqual([true]);
  fireEvent.click(retry);
  act(() => {
    first.resolve(undefined);
  });
  await waitFor(() => {
    expect(complete).toHaveBeenCalledExactlyOnceWith(
      [1, 2, 3, 4, 5].map(assetId),
    );
  });
  expect(new Set(attempts.get("2.png")).size).toBe(3);
  expect(active.mock.lastCall).toEqual([false]);
});

it("checks the original attempt after a lost response without uploading the file again", async () => {
  const requests: string[] = [];
  let attemptId = "";
  mockAdminTransport((config) => {
    const path = config.url ?? "";
    requests.push(path);
    if (config.method === "post") {
      selection(config);
      attemptId = String(
        AxiosHeaders.from(config.headers).get("Idempotency-Key"),
      );
      throw new AxiosError("Response lost", "ERR_NETWORK", config);
    }
    expect(path).toBe(`/media/uploads/${attemptId}`);
    return wire(config, {
      id: attemptId,
      mediaClass: "chapter_page",
      state: "accepted",
      assetId: assetId(1),
      safeFailureCode: null,
      createdAt: now,
      completedAt: now,
    });
  });
  const { complete } = mount();
  pick("1.png");
  await waitFor(() => {
    expect(complete).toHaveBeenCalledExactlyOnceWith([assetId(1)]);
  });
  expect(requests).toEqual(["/media/assets", `/media/uploads/${attemptId}`]);
});

it("keeps queued images after a rate limit and resumes the refused upload with the same key", async () => {
  const keys: string[] = [];
  const second = Promise.withResolvers<undefined>();
  let throttled = true;
  const files: string[] = [];
  mockAdminTransport(async (config) => {
    const file = selection(config);
    files.push(file);
    if (file === "1.png") {
      keys.push(
        String(AxiosHeaders.from(config.headers).get("Idempotency-Key")),
      );
      if (throttled) throw rejected(config, 429, "RATE_LIMIT_EXCEEDED");
    }
    if (file === "2.png") await second.promise;
    return accepted(config, Number(file[0]));
  });
  const { complete } = mount();
  pick("1.png", "2.png", "3.png");
  const resume = await screen.findByRole("button", { name: "استكمال الرفع" });
  act(() => {
    second.resolve(undefined);
  });
  await waitFor(() => expect(resume).toBeEnabled());
  expect(files).toEqual(["1.png", "2.png"]);
  expect(complete).not.toHaveBeenCalled();
  throttled = false;
  fireEvent.click(resume);
  await waitFor(() => {
    expect(complete).toHaveBeenCalledExactlyOnceWith([1, 2, 3].map(assetId));
  });
  expect(keys).toHaveLength(2);
  expect(keys[0]).toBe(keys[1]);
});

it("keeps the completed pages and disregards late uploads when stopping the batch", async () => {
  const late = Promise.withResolvers<undefined>();
  const requests: InternalAxiosRequestConfig[] = [];
  mockAdminTransport(async (config) => {
    const name = selection(config);
    requests.push(config);
    if (name === "1.png") await late.promise;
    return accepted(config, Number(name[0]));
  });
  const { complete, active } = mount();
  pick("1.png", "2.png", "3.png");
  await screen.findByText(/اكتمل رفع 2 من 3 صور/);
  fireEvent.click(screen.getByRole("button", { name: "إيقاف بقية الدفعة" }));
  expect(complete).toHaveBeenCalledExactlyOnceWith([assetId(2), assetId(3)]);
  expect(active.mock.lastCall).toEqual([false]);
  expect(requests[0]?.signal?.aborted).toBe(true);
  await act(async () => {
    late.resolve(undefined);
    await late.promise;
  });
  expect(complete).toHaveBeenCalledTimes(1);
});

it.each(["replace", "skip"] as const)(
  "keeps later successful images when the admin chooses to %s a corrupt file",
  async (resolution) => {
    mockAdminTransport((config) => {
      const file = selection(config);
      if (file === "bad.png") throw rejected(config, 422, "MEDIA_INVALID_FILE");
      return accepted(config, Number(file[0]));
    });
    const { complete } = mount();
    pick("1.png", "bad.png", "3.png");
    const replace = await screen.findByLabelText("استبدال الصورة 10");
    await screen.findByText(/اكتمل رفع 2 من 3 صور/);

    if (resolution === "replace") {
      fireEvent.change(replace, {
        target: {
          files: [new File(["image"], "2.png", { type: "image/png" })],
        },
      });
    } else {
      fireEvent.click(screen.getByRole("button", { name: "تخطي الصورة 10" }));
    }
    const expected = resolution === "replace" ? [1, 2, 3] : [1, 3];
    await waitFor(() => {
      expect(complete).toHaveBeenCalledExactlyOnceWith(expected.map(assetId));
    });
  },
);
