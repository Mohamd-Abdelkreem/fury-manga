import { createGiftDesignCommandSchema } from "@fury/contracts";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { AxiosError } from "axios";
import { afterEach, expect, it, vi } from "vitest";
import {
  adminHarness,
  frame,
  giftPage,
  now,
  paging,
  rejected,
  mockAdminTransport,
  restoreAdminAdapter,
  wire,
} from "../../test/admin-transport";
import { AdminGifts } from "./AdminGifts";
import { AdminGiftDialog } from "./AdminGiftDialog";

afterEach(() => {
  restoreAdminAdapter();
  vi.unstubAllGlobals();
});

it("keeps an empty catalog and sends search and type to the server", async () => {
  const { wrapper } = adminHarness();
  const filters: unknown[] = [];
  mockAdminTransport((config) => {
    if (config.url !== "/admin/gifts/designs")
      throw new Error("Unexpected request");
    filters.push(config.params);
    return wire(config, giftPage([]));
  });
  render(<AdminGifts />, { wrapper });
  expect(await screen.findByText("لا توجد تصاميم مطابقة")).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("البحث عن هدية"), {
    target: { value: "حلقة" },
  });
  fireEvent.change(screen.getByLabelText("تصفية حسب نوع الهدية"), {
    target: { value: "avatar_frame" },
  });
  await waitFor(() => {
    expect(filters).toContainEqual(
      expect.objectContaining({
        search: "حلقة",
        type: "avatar_frame",
        page: 1,
      }),
    );
  });
});

it("blocks pending and rejected uploads and recovers the same create after a lost reply", async () => {
  const { wrapper } = adminHarness();
  const requests: unknown[] = [];
  let releaseUpload: (() => void) | undefined;
  const pendingUpload = new Promise<void>((resolve) => {
    releaseUpload = resolve;
  });
  let uploads = 0;
  const originalUrl = URL;
  vi.stubGlobal(
    "URL",
    class extends originalUrl {
      static override createObjectURL() {
        return "blob:fury-accepted";
      }
      static override revokeObjectURL() {}
    },
  );
  const asset = {
    id: frame.mediaAssetId,
    mediaClass: "avatar_frame",
    status: "available",
    contentType: "image/png",
    byteLength: 10,
    width: 192,
    height: 192,
    contentPath: `/api/v1/media/assets/${frame.mediaAssetId}/content`,
    createdAt: now,
  };
  mockAdminTransport(async (config) => {
    if (config.url === "/media/assets" && config.method === "get")
      return wire(config, { items: [], pagination: paging(0, 20) });
    if (config.url === "/media/assets" && config.method === "post") {
      const data: unknown = config.data;
      expect(data instanceof FormData && data.get("mediaClass")).toBe(
        "avatar_frame",
      );
      uploads++;
      if (uploads === 1) {
        await pendingUpload;
        throw rejected(config, 422, "MEDIA_INVALID_FILE");
      }
      return wire(config, asset, 201);
    }
    if (config.url?.endsWith("/content")) {
      return {
        ...wire(config, null),
        data: new Blob(["png"], { type: "image/png" }),
      };
    }
    if (config.url === "/admin/gifts/designs" && config.method === "post") {
      requests.push(JSON.parse(String(config.data)) as unknown);
      if (requests.length === 1)
        throw new AxiosError("Reply lost", "ERR_NETWORK", config);
      return wire(config, frame);
    }
    if (config.url === "/admin/gifts/designs")
      return wire(config, giftPage(requests.length > 0 ? [frame] : []));
    throw new Error(`Unexpected request ${config.url ?? ""}`);
  });
  render(<AdminGifts />, { wrapper });
  fireEvent.click(screen.getByRole("button", { name: "إضافة تصميم جديد" }));
  expect(
    within(screen.getByRole("dialog")).queryByRole("option", {
      name: "مؤرشفة",
    }),
  ).toBeNull();
  fireEvent.change(screen.getByLabelText("اسم الهدية"), {
    target: { value: frame.name },
  });
  fireEvent.change(screen.getByLabelText("وصف الهدية"), {
    target: { value: frame.description },
  });
  const media = screen.getByLabelText("رفع صورة إطار مرشحة");
  const submit = screen.getByRole("button", { name: "إنشاء التصميم" });
  fireEvent.change(media, {
    target: {
      files: [new File(["invalid"], "bad.png", { type: "image/png" })],
    },
  });
  await waitFor(() => {
    expect(uploads).toBe(1);
  });
  expect(submit).toBeDisabled();
  releaseUpload?.();
  expect(
    await screen.findByText("ملف الصورة غير صالح لهذا النوع."),
  ).toBeInTheDocument();
  expect(submit).toBeDisabled();
  fireEvent.change(media, {
    target: { files: [new File(["valid"], "good.png", { type: "image/png" })] },
  });
  await waitFor(() => expect(submit).toBeEnabled());
  expect(requests).toHaveLength(0);
  fireEvent.click(submit);
  expect(await screen.findByText(/تعذر تأكيد حفظ التصميم/)).toBeInTheDocument();
  expect(screen.getByLabelText("اسم الهدية")).toHaveValue(frame.name);
  fireEvent.click(submit);
  expect(await screen.findByText("تم حفظ التصميم")).toBeInTheDocument();
  expect(requests).toHaveLength(2);
  expect(requests[0]).toMatchObject({
    name: frame.name,
    description: frame.description,
    type: frame.type,
    status: frame.status,
    mediaAssetId: frame.mediaAssetId,
    accentColor: frame.accentColor,
    tone: null,
  });
  expect(requests[1]).toEqual(requests[0]);
  expect(createGiftDesignCommandSchema.safeParse(requests[0]).success).toBe(
    true,
  );
});

it("uses the edit's opening version and keeps the other admin's fields on deliberate review", async () => {
  const { wrapper, client } = adminHarness();
  let latest = { ...frame, version: 4 };
  const writes: unknown[] = [];
  mockAdminTransport((config) => {
    if (config.url === "/media/assets")
      return wire(config, { items: [], pagination: paging(0, 20) });
    if (config.url === `/media/assets/${frame.mediaAssetId}`)
      throw rejected(config, 404, "NOT_FOUND");
    if (config.method === "patch") {
      const input = JSON.parse(String(config.data)) as {
        expectedVersion: number;
        name: string;
        description: string;
      };
      writes.push(input);
      if (input.expectedVersion !== latest.version)
        throw rejected(config, 409, "VERSION_CONFLICT");
      latest = {
        ...latest,
        name: input.name,
        description: input.description,
        version: latest.version + 1,
      };
    }
    return wire(config, latest);
  });
  const onSaved = vi.fn();
  render(
    <AdminGiftDialog
      isOpen
      giftId={frame.id}
      onClose={() => {}}
      onSaved={onSaved}
    />,
    { wrapper },
  );
  expect(
    await screen.findByRole("option", { name: "مؤرشفة" }),
  ).toBeInTheDocument();
  const description = screen.getByLabelText("وصف الهدية");
  fireEvent.change(description, { target: { value: "وصف المسودة" } });
  latest = { ...latest, name: "اسم المدير الآخر", version: 5 };
  await act(() => client.invalidateQueries({ queryKey: ["admin-live"] }));
  const save = screen.getByRole("button", { name: "حفظ التعديلات" });
  fireEvent.click(save);
  const review = await screen.findByRole("button", {
    name: "مراجعة أحدث نسخة",
  });
  expect(description).toHaveValue("وصف المسودة");
  expect(save).toBeDisabled();
  expect(latest.name).toBe("اسم المدير الآخر");
  expect(writes).toEqual([expect.objectContaining({ expectedVersion: 4 })]);
  fireEvent.click(review);
  await waitFor(() => expect(save).toBeEnabled());
  fireEvent.click(save);
  await waitFor(() => {
    expect(onSaved).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "اسم المدير الآخر",
        description: "وصف المسودة",
        version: 6,
      }),
    );
  });
});
