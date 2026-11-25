import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { ReaderResume } from "@fury/contracts";
import { readerApi } from "../api/reader.api";
import { WorkResume } from "./WorkResume";

const account = {
  user: {
    id: "1b3d904e-a46c-4dd8-9cb7-d0767546ea95",
    status: "ACTIVE",
    emailVerifiedAt: "2026-11-15T00:00:00Z",
    fullName: "Reader",
    email: "proof@example.test",
    role: "USER",
    createdAt: "2026-11-15T00:00:00Z",
    updatedAt: "2026-11-15T00:00:00Z",
  },
};
const available: ReaderResume = {
  state: "available",
  workSlug: "example-work",
  destination: {
    chapterId: "22222222-2222-4222-8222-222222222222",
    chapterNumber: 53,
    locator: null,
  },
  anchorStatus: "changed",
  percentage: 50,
  completedAt: null,
  version: 3,
};
const mount = () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  client.setQueryData(["auth", "session"], account);
  render(
    <QueryClientProvider client={client}>
      <WorkResume workSlug="example-work" />
    </QueryClientProvider>,
  );
  return client;
};
describe("canonical Work-detail resume", () => {
  it.each<[ReaderResume, string]>([
    [{ state: "none" }, "لا يوجد موضع قراءة محفوظ لهذا العمل."],
    [
      {
        state: "unavailable",
        historyPresent: true,
        completed: false,
      },
      "موضع القراءة المحفوظ غير متاح حاليًا. اختر فصلًا منشورًا.",
    ],
  ])(
    "keeps non-destination state %j explicit without a write",
    async (resume, message) => {
      vi.spyOn(readerApi, "getResume").mockResolvedValue(resume);
      const save = vi.spyOn(readerApi, "saveProgress");
      const open = vi.spyOn(readerApi, "recordOpen");
      mount();
      expect(await screen.findByText(message)).toBeInTheDocument();
      expect(screen.queryByRole("link")).not.toBeInTheDocument();
      expect(save).not.toHaveBeenCalled();
      expect(open).not.toHaveBeenCalled();
    },
  );
  it("links the canonical Chapter, discloses changed-anchor fallback and hides it on logout", async () => {
    vi.spyOn(readerApi, "getResume").mockResolvedValue(available);
    const client = mount();
    expect(
      await screen.findByRole("link", { name: "متابعة القراءة — الفصل 53" }),
    ).toHaveAttribute("href", "/story/example-work/chapter/53");
    expect(
      screen.getByText("تغيّر محتوى الفصل؛ ستبدأ القراءة من بدايته."),
    ).toBeInTheDocument();
    act(() => {
      client.setQueryData(["auth", "session"], null);
    });
    await waitFor(() => {
      expect(screen.queryByRole("link")).not.toBeInTheDocument();
    });
  });
});
