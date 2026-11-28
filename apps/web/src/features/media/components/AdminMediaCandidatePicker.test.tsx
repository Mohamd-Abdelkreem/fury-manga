import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useCallback, useState } from "react";
import { afterEach, expect, it, vi } from "vitest";

import {
  adminHarness,
  mockAdminTransport,
  now,
  paging,
  rejected,
  restoreAdminAdapter,
  wire,
} from "@/features/admin/test/admin-transport";
import { AdminMediaCandidatePicker } from "./AdminMediaCandidatePicker";

afterEach(() => {
  restoreAdminAdapter();
  vi.unstubAllGlobals();
});

it.each(["replace", "cancel"] as const)(
  "keeps or releases a paused Chapter batch when the admin chooses to %s",
  async (resolution) => {
    const { wrapper } = adminHarness();
    const selected: Array<string | null> = [];
    const activity = vi.fn<(active: boolean) => void>();
    const uploads: string[] = [];
    const accepted = new Map([
      ["first.png", "bed3359a-764c-4718-86ee-6622eef55072"],
      ["replacement.png", "bf66dc10-effe-44a2-91bf-9c907db6d817"],
      ["last.png", "89593896-8e56-49f1-a43c-0ddcfdac7276"],
    ]);
    const BaseUrl = URL;
    vi.stubGlobal(
      "URL",
      class extends BaseUrl {
        static override createObjectURL() {
          return "blob:chapter";
        }
        static override revokeObjectURL() {}
      },
    );
    mockAdminTransport((config) => {
      if (config.url?.endsWith("/content"))
        return {
          ...wire(config, null),
          data: new Blob(["page"], { type: "image/png" }),
        };
      if (config.method !== "post")
        return wire(config, { items: [], pagination: paging(0, 20) });
      const body: unknown = config.data;
      const file = body instanceof FormData ? body.get("file") : null;
      if (!(file instanceof File))
        throw new Error("Missing Chapter upload file");
      uploads.push(file.name);
      const id = accepted.get(file.name);
      if (id === undefined) throw rejected(config, 422, "MEDIA_INVALID_FILE");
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
    });
    function ChapterPicker() {
      const [active, setActive] = useState(false);
      const change = useCallback((pending: boolean) => {
        setActive(pending);
        activity(pending);
      }, []);
      return (
        <AdminMediaCandidatePicker
          mediaClass="chapter_page"
          label="صفحات"
          batchActive={active}
          onAssetSelected={(id) => selected.push(id)}
          onBatchActiveChange={change}
        />
      );
    }
    render(<ChapterPicker />, { wrapper });
    const input = screen.getByLabelText("صفحات");
    expect(input).toHaveAttribute("multiple");
    const file = (name: string) =>
      new File(["page"], name, { type: "image/png" });
    fireEvent.change(input, {
      target: { files: ["first.png", "bad.png", "last.png"].map(file) },
    });
    expect(
      await screen.findByText("ملف الصورة غير صالح لهذا النوع."),
    ).toBeInTheDocument();
    expect(selected).toEqual([accepted.get("first.png")]);
    expect(uploads).toEqual(["first.png", "bad.png"]);
    expect(activity.mock.lastCall).toEqual([true]);
    if (resolution === "cancel") {
      fireEvent.click(
        screen.getByRole("button", { name: "إلغاء بقية الدفعة" }),
      );
      expect(
        await screen.findByText(/يمكنك حفظ الصفحات الظاهرة/),
      ).toBeInTheDocument();
      expect(activity.mock.lastCall).toEqual([false]);
      expect(selected).toEqual([accepted.get("first.png")]);
      expect(uploads).toEqual(["first.png", "bad.png"]);
      return;
    }
    fireEvent.change(input, { target: { files: [file("replacement.png")] } });
    await waitFor(() => {
      expect(selected).toEqual([
        accepted.get("first.png"),
        accepted.get("replacement.png"),
        accepted.get("last.png"),
      ]);
    });
    expect(uploads).toEqual([
      "first.png",
      "bad.png",
      "replacement.png",
      "last.png",
    ]);
    expect(activity.mock.lastCall).toEqual([false]);
  },
);

it.each(["work_cover", "avatar_frame", "comment_decoration"] as const)(
  "keeps %s single-file",
  (mediaClass) => {
    const { wrapper } = adminHarness();
    mockAdminTransport((config) =>
      wire(config, { items: [], pagination: paging(0, 20) }),
    );
    render(<AdminMediaCandidatePicker mediaClass={mediaClass} label="صورة" />, {
      wrapper,
    });
    expect(screen.getByLabelText("صورة")).not.toHaveAttribute("multiple");
  },
);

it("exposes the visible size hint as the upload field description", () => {
  const { wrapper } = adminHarness();
  const hint = "المقاس المقترح 1200 × 1600 بكسل (عرض × ارتفاع).";
  render(
    <AdminMediaCandidatePicker
      mediaClass="work_cover"
      label="رفع غلاف جديد"
      hint={hint}
      showSavedMedia={false}
    />,
    { wrapper },
  );

  expect(screen.getByText(hint)).toBeVisible();
  expect(screen.getByLabelText("رفع غلاف جديد")).toHaveAccessibleDescription(
    hint,
  );
});
