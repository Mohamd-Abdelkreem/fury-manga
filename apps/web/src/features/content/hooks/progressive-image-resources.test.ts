import { waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SafeMediaError } from "@/features/media/api/media.api";
import {
  createProgressiveImageResources,
  classifyMediaImageFailure,
} from "./progressive-image-resources";

const pages = Array.from({ length: 30 }, (_, index) => ({
  assetId: `page-${String(index)}`,
  width: 600,
  height: 800,
  byteLength: 4,
}));
type ImageResult = { blob: Blob; width: number; height: number };
const image = (): ImageResult => ({
  blob: new Blob(["page"], { type: "image/png" }),
  width: 600,
  height: 800,
});
const owned: ReturnType<typeof createProgressiveImageResources>[] = [];
let live: Set<string>;
let sequence: number;

beforeEach(() => {
  live = new Set();
  sequence = 0;
  vi.spyOn(URL, "createObjectURL").mockImplementation(() => {
    const url = `blob:page-${String(sequence++)}`;
    live.add(url);
    return url;
  });
  vi.spyOn(URL, "revokeObjectURL").mockImplementation((url) => {
    live.delete(url);
  });
});
afterEach(() => {
  for (const owner of owned.splice(0)) owner.dispose();
  expect(live.size).toBe(0);
  vi.unstubAllGlobals();
});

const harness = () => {
  const requested: string[] = [];
  const pending = new Map<
    string,
    {
      signal: AbortSignal;
      resolve: (value: ImageResult) => void;
      reject: (error: unknown) => void;
    }
  >();
  const owner = createProgressiveImageResources(
    pages,
    (page, signal) => {
      requested.push(page.assetId);
      return new Promise<ImageResult>((resolve, reject) => {
        pending.set(page.assetId, { signal, resolve, reject });
      });
    },
    false,
    { constrained: false, classifyFailure: classifyMediaImageFailure },
  );
  owned.push(owner);
  const finish = async (id: string) => {
    const request = pending.get(id);
    pending.delete(id);
    request?.resolve(image());
    await waitFor(() => {
      expect(owner.getSnapshot().get(id)?.phase).toBe("ready");
    });
  };
  return { owner, requested, pending, finish };
};

describe("private viewer resource ownership", () => {
  it("reserves enough for a larger Chapter page with unknown byte length and loads it when visible", async () => {
    const largerPage = { assetId: "large-page", width: 600, height: 800 };
    const requested: string[] = [];
    const largeImage = new Blob([new Uint8Array(20 * 1024 * 1024)], {
      type: "image/png",
    });
    const owner = createProgressiveImageResources(
      [
        { assetId: "first-page", width: 600, height: 800, byteLength: 4 },
        largerPage,
      ],
      (page) => {
        requested.push(page.assetId);
        return Promise.resolve(
          page.assetId === largerPage.assetId
            ? { ...image(), blob: largeImage }
            : image(),
        );
      },
      false,
      { constrained: false, classifyFailure: classifyMediaImageFailure },
    );
    owned.push(owner);
    owner.activate();
    await waitFor(() => {
      expect(owner.getSnapshot().get("first-page")?.phase).toBe("ready");
    });
    expect(requested).toEqual(["first-page"]);

    owner.setPosition(1, "continuous");
    await waitFor(() => {
      expect(owner.getSnapshot().get(largerPage.assetId)).toMatchObject({
        phase: "ready",
        bytes: largeImage.size,
      });
    });
    expect(requested.filter((id) => id === largerPage.assetId)).toHaveLength(1);
  });

  it("loads visible first, bounds background work, deduplicates observer events and extends before the boundary", async () => {
    const { owner, requested, pending, finish } = harness();
    owner.activate();
    expect(requested).toEqual(["page-0"]);
    await finish("page-0");
    expect(pending.size).toBe(2);
    for (let index = 1; index < 10; index++)
      await finish(`page-${String(index)}`);
    expect(requested).toHaveLength(10);
    for (let event = 0; event < 20; event++) owner.setPosition(0, "continuous");
    expect(requested).toHaveLength(10);
    owner.setPosition(4, "continuous");
    expect(requested.slice(-2)).toEqual(["page-10", "page-11"]);
    expect(requested).not.toContain("page-20");
  });

  it("keeps aborted slots occupied until settlement and gives a direct jump priority over obsolete background work", async () => {
    const { owner, requested, pending, finish } = harness();
    owner.activate();
    await finish("page-0");
    const obsolete = [...pending.values()];
    owner.setPosition(24, "continuous");
    expect(obsolete.every((request) => request.signal.aborted)).toBe(true);
    expect(requested).not.toContain("page-24");
    for (const request of obsolete) request.resolve(image());
    pending.clear();
    await waitFor(() => {
      expect(requested.at(-1)).toBe("page-24");
    });
    await finish("page-24");
    expect(owner.getSnapshot().has("page-0")).toBe(false);
    owner.setPosition(3, "single");
    expect(live.size).toBeLessThanOrEqual(5);
  });

  it("holds a confirmed denial across late responses until deliberate fresh retry", async () => {
    const { owner, pending, finish } = harness();
    owner.activate();
    await finish("page-0");
    const late = pending.get("page-2");
    pending
      .get("page-1")
      ?.reject(new SafeMediaError("FORBIDDEN", 403, "denied"));
    await waitFor(() => {
      expect(live.size).toBe(0);
    });
    late?.resolve(image());
    pending.clear();
    await waitFor(() => {
      expect(owner.getSnapshot().get("page-0")?.code).toBe("FORBIDDEN");
    });
    owner.setPosition(1, "continuous");
    expect(pending.size).toBe(0);
    owner.retry("page-1");
    await waitFor(() => {
      expect(pending.has("page-1")).toBe(true);
    });
    const interruptedRecovery = pending.get("page-1");
    owner.setPosition(24, "continuous");
    expect(interruptedRecovery?.signal.aborted).toBe(true);
    expect(owner.getSnapshot().get("page-24")?.code).toBe("FORBIDDEN");
    interruptedRecovery?.resolve(image());
    pending.clear();
    await waitFor(() => {
      expect(owner.getSnapshot().get("page-24")?.phase).toBe("error");
    });
    owner.retry("page-24");
    await waitFor(() => {
      expect(pending.has("page-24")).toBe(true);
    });
    await finish("page-24");
    expect(owner.getSnapshot().get("page-24")?.url).toBeDefined();
  });

  it("keeps individual failures retryable and ignores obsolete display errors", async () => {
    const { owner, pending, finish, requested } = harness();
    owner.activate();
    pending
      .get("page-0")
      ?.reject(new SafeMediaError("MEDIA_UNAVAILABLE", 503, "unavailable"));
    pending.clear();
    await waitFor(() => {
      expect(owner.getSnapshot().get("page-0")?.phase).toBe("error");
    });
    owner.retry("page-0");
    owner.retry("page-0");
    expect(requested).toEqual(["page-0", "page-0"]);
    await finish("page-0");
    const url = owner.getSnapshot().get("page-0")?.url;
    owner.failedDisplay("page-0", "blob:obsolete");
    expect(owner.getSnapshot().get("page-0")?.url).toBe(url);
    if (url === undefined) throw new Error("Missing ready image");
    owner.failedDisplay("page-0", url);
    expect(owner.getSnapshot().get("page-0")?.phase).toBe("error");
  });

  it.each([
    {
      budget: "decoded",
      width: 4000,
      height: 6000,
      bytes: 4,
      retained: 1,
      reduced: false,
    },
    {
      budget: "encoded",
      width: 600,
      height: 800,
      bytes: 12 * 1024 * 1024,
      retained: 2,
      reduced: false,
    },
    {
      budget: "encoded under reduced motion",
      width: 600,
      height: 800,
      bytes: 12 * 1024 * 1024,
      retained: 2,
      reduced: true,
    },
  ])(
    "bounds $budget retention during constrained single-page navigation",
    async ({ width, height, bytes, retained, reduced }) => {
      let largest = 0;
      const owner = createProgressiveImageResources(
        pages.map((page) => ({ ...page, width, height, byteLength: bytes })),
        () =>
          Promise.resolve({
            blob: new Blob([new Uint8Array(bytes)], { type: "image/png" }),
            width,
            height,
          }),
        reduced,
        { constrained: true, classifyFailure: classifyMediaImageFailure },
      );
      owned.push(owner);
      owner.subscribe(() => {
        largest = Math.max(
          largest,
          [...owner.getSnapshot().values()].filter(
            (resource) => resource.phase === "ready",
          ).length,
        );
      });
      owner.activate();
      await waitFor(() => {
        expect(owner.getSnapshot().get("page-0")?.phase).toBe("ready");
      });
      owner.setPosition(20, "single");
      await waitFor(() => {
        expect(owner.getSnapshot().get("page-20")?.phase).toBe("ready");
      });
      expect(largest).toBeLessThanOrEqual(retained);
      expect(live.size).toBeLessThanOrEqual(retained);
    },
  );

  it("retains neighbours when evicting them still cannot admit a costly page", async () => {
    const requests: string[] = [];
    const pending: { id: string; finish: () => void }[] = [];
    const costlyPages = pages.map((page, index) => ({
      ...page,
      width: index === 24 ? 2000 : 800,
      height: index === 24 ? 9000 : 1600,
    }));
    const owner = createProgressiveImageResources(
      costlyPages,
      (page) =>
        new Promise((resolve) => {
          requests.push(page.assetId);
          pending.push({
            id: page.assetId,
            finish: () => {
              resolve({
                blob: new Blob(["page"], { type: "image/png" }),
                width: page.width ?? 0,
                height: page.height ?? 0,
              });
            },
          });
        }),
      false,
      { constrained: false, classifyFailure: classifyMediaImageFailure },
    );
    owned.push(owner);
    owner.setPosition(14, "continuous");
    owner.activate();
    for (let turn = 0; turn < 20; turn++) {
      const request = pending.shift();
      if (request === undefined) break;
      request.finish();
      await waitFor(() => {
        expect(owner.getSnapshot().get(request.id)?.phase).toBe("ready");
      });
    }
    expect(new Set(requests).size).toBe(requests.length);
    expect(requests).not.toContain("page-24");
    expect(owner.getSnapshot().get("page-29")?.phase).toBe("ready");
    const before = requests.length;
    for (let repeat = 0; repeat < 5; repeat++)
      owner.setPosition(14, "continuous");
    expect(requests).toHaveLength(before);
  });

  it("reserves encoded source bytes when retrying a much smaller generated still", async () => {
    // Browser decode/canvas boundaries produce a one-byte still from a 198-byte source.
    vi.stubGlobal(
      "Image",
      class {
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;
        naturalWidth = 600;
        naturalHeight = 800;
        set src(value: string) {
          if (value !== "") queueMicrotask(() => this.onload?.());
        }
      },
    );
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      drawImage: vi.fn(),
    } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(
      (done) => {
        done(new Blob(["s"], { type: "image/png" }));
      },
    );
    const encoded = new Uint8Array(198);
    encoded.set(new TextEncoder().encode("RIFF"));
    encoded.set(new TextEncoder().encode("WEBPVP8X"), 8);
    encoded[16] = 10;
    encoded[20] = 2;
    encoded.set(new TextEncoder().encode("ANMF"), 30);
    encoded.set(new TextEncoder().encode("ANMF"), 38);
    const animated = new Blob([encoded], { type: "image/webp" });
    const staticImage = new Blob([new Uint8Array(12 * 1024 * 1024 - 50)], {
      type: "image/png",
    });
    let animatedReads = 0;
    let finishRetry: (() => void) | undefined;
    const owner = createProgressiveImageResources(
      [animated, staticImage, staticImage].map((blob, index) => ({
        assetId: String(index),
        width: 600,
        height: 800,
        byteLength: blob.size,
      })),
      (page) => {
        const blob = page.assetId === "0" ? animated : staticImage;
        if (page.assetId === "0" && ++animatedReads === 2)
          return new Promise((resolve) => {
            finishRetry = () => {
              resolve({ blob, width: 600, height: 800 });
            };
          });
        return Promise.resolve({ blob, width: 600, height: 800 });
      },
      true,
      { constrained: false, classifyFailure: classifyMediaImageFailure },
    );
    owned.push(owner);
    owner.activate();
    await waitFor(() => {
      expect(
        [...owner.getSnapshot().values()].filter(
          (entry) => entry.phase === "ready",
        ),
      ).toHaveLength(3);
    });
    expect(owner.getSnapshot().get("0")?.stillBytes).toBe(1);
    owner.retry("0");
    expect(animatedReads).toBe(2);
    // The still estimate cannot reserve one byte while a 198-byte source is pending.
    expect(
      [...owner.getSnapshot().values()].filter(
        (entry) => entry.phase === "ready",
      ),
    ).toHaveLength(1);
    owner.dispose();
    finishRetry?.();
    await owner.whenSettled();
    expect(live.size).toBe(0);
  });

  it("disposes late results without retaining URLs and can reactivate under Strict Mode", async () => {
    const { owner, pending } = harness();
    owner.activate();
    const late = pending.get("page-0");
    owner.dispose();
    owner.activate();
    expect(late?.signal.aborted).toBe(true);
    late?.resolve(image());
    pending.clear();
    await waitFor(() => {
      expect(pending.has("page-0")).toBe(true);
    });
    owner.dispose();
    pending.get("page-0")?.resolve(image());
    await waitFor(() => {
      expect(owner.getSnapshot().size).toBe(0);
    });
    expect(live.size).toBe(0);
  });
});
