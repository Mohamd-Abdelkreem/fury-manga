import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  fireEvent,
  render,
  screen,
  cleanup,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readerSaveBodySchema, type ReaderProgress } from "@fury/contracts";
import { readerApi, SafeReaderError } from "../api/reader.api";
import {
  useReaderProgress,
  SAVE_TRAILING_MS,
} from "../hooks/use-reader-progress";
import { readerKeys } from "../model/reader.keys";
import { readerSessionScopeFor } from "../model/reader-access";
import { ReaderSaveFeedback } from "./ReaderSaveFeedback";

const account = {
  user: {
    id: "1b3d904e-a46c-4dd8-9cb7-d0767546ea95",
    status: "ACTIVE",
    emailVerifiedAt: "2026-11-15T00:00:00Z",
  },
};
function Harness() {
  const save = useReaderProgress({
    workSlug: "example-work",
    chapterNumber: 3,
    contentToken: "a".repeat(64),
    acknowledged: { state: "none" },
  });
  return (
    <>
      <button
        onClick={() => {
          save.observe({
            position: {
              kind: "illustrated",
              pageId: "33333333-3333-4333-8333-333333333333",
              assetId: "44444444-4444-4444-8444-444444444444",
              offset: 0.2,
            },
            readingEdge: {
              kind: "illustrated",
              pageId: "33333333-3333-4333-8333-333333333333",
              assetId: "44444444-4444-4444-8444-444444444444",
              fraction: 0.4,
            },
            percentage: 40,
          });
        }}
      >
        Read
      </button>
      <ReaderSaveFeedback
        state={save.state}
        retry={save.retry}
        reconcile={save.reconcile}
      />
    </>
  );
}
const mount = () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  client.setQueryData(["auth", "session"], account);
  client.setQueryData(
    readerKeys.descriptor(
      readerSessionScopeFor(client, account.user.id),
      "example-work",
      3,
    ),
    {
      workSlug: "example-work",
      workTitle: "Example",
      workType: "manga",
      authorName: null,
      chapterId: "22222222-2222-4222-8222-222222222222",
      chapterNumber: 3,
      chapterTitle: "Chapter 3",
      contentToken: "a".repeat(64),
      previousChapter: null,
      nextChapter: null,
      content: {
        contentType: "illustrated",
        pages: [
          {
            pageId: "33333333-3333-4333-8333-333333333333",
            assetId: "44444444-4444-4444-8444-444444444444",
            width: 600,
            height: 900,
            byteLength: 4,
          },
        ],
      },
    },
  );
  render(
    <QueryClientProvider client={client}>
      <Harness />
    </QueryClientProvider>,
  );
};
beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(readerApi, "getProgress").mockResolvedValue({ state: "none" });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
const advance = async () => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(SAVE_TRAILING_MS);
  });
};

describe("actual save-owner feedback", () => {
  it.each([
    [
      new SafeReaderError("RATE_LIMIT_EXCEEDED", 429, "", [], 12),
      "انتظر 12 ثانية",
    ],
    [new SafeReaderError("VALIDATION_ERROR", 400), "أعد فتح الفصل"],
    [new SafeReaderError("FORBIDDEN", 403), "حدّث الصفحة"],
    [
      new SafeReaderError("READING_PROGRESS_CONFLICT", 409),
      "تغيّر موضع القراءة المحفوظ",
    ],
  ])(
    "shows actionable Arabic for %s without claiming a save",
    async (error, expected) => {
      vi.spyOn(readerApi, "saveProgress").mockRejectedValue(error);
      mount();
      fireEvent.click(screen.getByRole("button", { name: "Read" }));
      expect(screen.getByRole("status")).toHaveTextContent("بانتظار الحفظ");
      expect(screen.getByRole("status")).not.toHaveTextContent("تغيّر");
      await advance();
      expect(screen.getByRole("status")).toHaveTextContent(expected);
      expect(screen.getByRole("status")).not.toHaveTextContent("سيُحفظ لاحقًا");
    },
  );
  it("checks an uncertain receipt before exposing its identical retry", async () => {
    const save = vi
      .spyOn(readerApi, "saveProgress")
      .mockRejectedValue(new SafeReaderError("NETWORK_ERROR", 0));
    mount();
    fireEvent.click(screen.getByRole("button", { name: "Read" }));
    await advance();
    expect(screen.getByRole("status")).toHaveTextContent("لم يُؤكَّد");
    expect(
      screen.queryByRole("button", { name: "إعادة محاولة الحفظ" }),
    ).not.toBeInTheDocument();
    await act(async () => {
      fireEvent.click(
        screen.getByRole("button", { name: "التحقق من الموضع المحفوظ" }),
      );
      await Promise.resolve();
    });
    await act(async () => {
      fireEvent.click(
        screen.getByRole("button", { name: "إعادة محاولة الحفظ" }),
      );
      await Promise.resolve();
    });
    expect(save).toHaveBeenCalledTimes(2);
    expect(save.mock.calls[1]?.[3]).toEqual(save.mock.calls[0]?.[3]);
  });
  it("resolves a committed lost acknowledgement by checking without another write", async () => {
    let committed: ReaderProgress = { state: "none" };
    const save = vi
      .spyOn(readerApi, "saveProgress")
      .mockImplementation((_work, _chapter, _chapterId, body) => {
        const command = readerSaveBodySchema.parse(body);
        committed = {
          state: "saved",
          workSlug: "example-work",
          chapterId: "22222222-2222-4222-8222-222222222222",
          locator: command.position,
          percentage: command.approximatePercentage,
          anchorStatus: "valid",
          version: 1,
          lastCommandId: command.commandId,
          completedAt: null,
          updatedAt: "2026-11-15T00:00:00Z",
        };
        return Promise.reject(new SafeReaderError("NETWORK_ERROR", 0));
      });
    vi.spyOn(readerApi, "getProgress").mockImplementation(() =>
      Promise.resolve(committed),
    );
    mount();
    fireEvent.click(screen.getByRole("button", { name: "Read" }));
    await advance();
    await act(async () => {
      fireEvent.click(
        screen.getByRole("button", { name: "التحقق من الموضع المحفوظ" }),
      );
      await Promise.resolve();
    });
    expect(screen.getByRole("status")).toHaveTextContent("حُفظ موضع القراءة");
    expect(save).toHaveBeenCalledTimes(1);
    expect(
      screen.queryByRole("button", { name: "إعادة محاولة الحفظ" }),
    ).not.toBeInTheDocument();
  });
});

it("distinguishes retained completion from reading changed content", () => {
  render(
    <ReaderSaveFeedback
      state={{ phase: "idle", outcome: null }}
      completed
      changedAnchor
      retry={() => Promise.resolve()}
      reconcile={() => Promise.resolve()}
    />,
  );
  expect(
    screen.getByRole("status", { name: "تغيّر موضع القراءة" }),
  ).toHaveTextContent("لا يعني ذلك قراءة المحتوى الجديد");
  expect(
    screen.getByRole("status", { name: "حالة حفظ موضع القراءة" }),
  ).not.toHaveTextContent("اكتمل الفصل");
});
