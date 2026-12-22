import { render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import {
  adminHarness,
  mockAdminTransport,
  now,
  paging,
  restoreAdminAdapter,
  wire,
} from "@/features/admin/test/admin-transport";
import { AdminMediaCandidatePicker } from "./AdminMediaCandidatePicker";

afterEach(() => {
  restoreAdminAdapter();
  vi.unstubAllGlobals();
});

it.each([
  "work_cover",
  "work_background",
  "avatar_frame",
  "comment_decoration",
] as const)("keeps %s single-file", (mediaClass) => {
  const { wrapper } = adminHarness();
  mockAdminTransport((config) =>
    wire(config, { items: [], pagination: paging(0, 20) }),
  );
  render(<AdminMediaCandidatePicker mediaClass={mediaClass} label="صورة" />, {
    wrapper,
  });
  expect(screen.getByLabelText("صورة")).not.toHaveAttribute("multiple");
  expect(
    screen.queryByRole("heading", { name: "وسائط محفوظة لهذا النوع" }),
  ).not.toBeInTheDocument();
});

it("exposes the visible size hint as the upload field description", () => {
  const { wrapper } = adminHarness();
  const hint = "المقاس المقترح 1200 × 1600 بكسل (عرض × ارتفاع).";
  render(
    <AdminMediaCandidatePicker
      mediaClass="work_cover"
      label="رفع غلاف جديد"
      hint={hint}
    />,
    { wrapper },
  );

  expect(screen.getByText(hint)).toBeVisible();
  expect(screen.getByLabelText("رفع غلاف جديد")).toHaveAccessibleDescription(
    hint,
  );
});

it("previews the attached cover without selecting it or fetching a saved-media list", async () => {
  const { wrapper } = adminHarness();
  const attachedId = "bed3359a-764c-4718-86ee-6622eef55072";
  const assetPath = `/media/assets/${attachedId}`;
  const selected = vi.fn<(id: string | null) => void>();
  const reads: string[] = [];
  const BaseUrl = URL;
  vi.stubGlobal(
    "URL",
    class extends BaseUrl {
      static override createObjectURL() {
        return "blob:attached-cover";
      }
      static override revokeObjectURL() {}
    },
  );
  mockAdminTransport((config) => {
    const path = config.url ?? "";
    reads.push(path);
    if (path === `${assetPath}/content`)
      return {
        ...wire(config, null),
        data: new Blob(["cover"], { type: "image/png" }),
      };
    return wire(config, {
      id: attachedId,
      mediaClass: "work_cover",
      status: "available",
      contentType: "image/png",
      byteLength: 5,
      width: 720,
      height: 960,
      contentPath: `/api/v1${assetPath}/content`,
      createdAt: now,
    });
  });
  render(
    <AdminMediaCandidatePicker
      mediaClass="work_cover"
      label="رفع غلاف جديد"
      initialAssetId={attachedId}
      onAssetSelected={selected}
    />,
    { wrapper, reactStrictMode: true },
  );

  expect(
    await screen.findByText("هذه معاينة للصورة المرتبطة حاليًا."),
  ).toBeVisible();
  expect(
    await screen.findByRole("img", { name: "معاينة رفع غلاف جديد" }),
  ).toBeVisible();
  expect(selected).not.toHaveBeenCalled();
  expect(reads).toEqual([assetPath, `${assetPath}/content`]);
});
