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
import { GiftArtwork } from "./GiftArtwork";
import { AdminGifts } from "./AdminGifts";
import { AdminGiftDialog } from "./AdminGiftDialog";
import styles from "./AdminGifts.module.css";

afterEach(() => {
  restoreAdminAdapter();
  vi.unstubAllGlobals();
});

it("loads gift thumbnails only while in view and releases the private image on exit", async () => {
  const { wrapper } = adminHarness();
  let visibility: (entries: { isIntersecting: boolean }[]) => void;
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(callback: typeof visibility) {
        visibility = callback;
      }
      observe() {}
      disconnect() {}
    },
  );
  const revoke = vi.spyOn(URL, "revokeObjectURL");
  vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:gift-thumb");
  const reads: string[] = [];
  mockAdminTransport((config) => {
    reads.push(config.url ?? "");
    return {
      ...wire(config, null),
      data: new Blob(["image"], { type: "image/png" }),
    };
  });
  const path = `/admin/gifts/designs/${frame.id}/rendition`;
  render(
    <GiftArtwork
      purpose="thumbnail"
      gift={{ ...frame, thumbnail: { path, version: frame.version } }}
    />,
    { wrapper },
  );
  expect(reads).toEqual([]);
  act(() => {
    visibility([{ isIntersecting: true }]);
  });
  expect(await screen.findByRole("img", { name: frame.name })).toHaveAttribute(
    "src",
    "blob:gift-thumb",
  );
  expect(reads).toEqual([path]);
  act(() => {
    visibility([{ isIntersecting: false }]);
  });
  expect(revoke).toHaveBeenCalledWith("blob:gift-thumb");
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
  const savedMediaReads: unknown[] = [];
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
    if (config.url === "/media/assets" && config.method === "get") {
      savedMediaReads.push(config.params);
      return wire(config, { items: [], pagination: paging(0, 20) });
    }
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
  const dialog = within(screen.getByRole("dialog"));
  expect(dialog.queryByRole("option", { name: "مؤرشفة" })).toBeNull();
  expect(
    dialog.queryByRole("heading", { name: "وسائط محفوظة لهذا النوع" }),
  ).toBeNull();
  const giftType = dialog.getByLabelText("نوع الهدية");
  fireEvent.change(giftType, { target: { value: "comment_decoration" } });
  expect(dialog.getByLabelText("رفع صورة زخرفة مرشحة")).toBeEnabled();
  expect(
    dialog.queryByRole("heading", { name: "وسائط محفوظة لهذا النوع" }),
  ).toBeNull();
  fireEvent.change(giftType, { target: { value: "avatar_frame" } });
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
  expect(savedMediaReads).toEqual([]);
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
  expect(
    screen.queryByRole("heading", { name: "وسائط محفوظة لهذا النوع" }),
  ).toBeNull();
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
  expect(writes).toEqual([
    expect.objectContaining({
      expectedVersion: 4,
      mediaAssetId: frame.mediaAssetId,
    }),
  ]);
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

it("wires flex-bounded scrollable form classes for both create and edit dialogs", async () => {
  const { wrapper } = adminHarness();
  mockAdminTransport((config) => {
    if (config.url === "/media/assets")
      return wire(config, { items: [], pagination: paging(0, 20) });
    if (config.url === `/media/assets/${frame.mediaAssetId}`)
      throw rejected(config, 404, "NOT_FOUND");
    if (config.url === `/admin/gifts/designs/${frame.id}`)
      return wire(config, frame);
    throw new Error(`Unexpected request ${config.url ?? ""}`);
  });

  const createView = render(
    <AdminGiftDialog isOpen onClose={() => {}} onSaved={() => {}} />,
    { wrapper },
  );
  const createDialog = screen.getByRole("dialog");
  const createContent = createDialog.firstElementChild;
  expect(createContent).toHaveClass(styles["modalContent"] ?? "");
  const createForm = createContent?.querySelector("form");
  expect(createForm).not.toBeNull();
  expect(createForm).toHaveClass(styles["modalForm"] ?? "");
  expect(
    createForm?.querySelector(`.${styles["modalHeader"] ?? ""}`),
  ).not.toBeNull();
  expect(
    createForm?.querySelector(`.${styles["modalBody"] ?? ""}`),
  ).not.toBeNull();
  expect(
    createForm?.querySelector(`.${styles["modalFooter"] ?? ""}`),
  ).not.toBeNull();
  expect(
    within(createDialog).queryByText("اللون المميز (Accent Color)"),
  ).toBeNull();
  expect(within(createDialog).queryByLabelText("رمز اللون المميز")).toBeNull();
  fireEvent.change(within(createDialog).getByLabelText("نوع الهدية"), {
    target: { value: "comment_decoration" },
  });
  expect(
    within(createDialog).queryByLabelText("نبرة الزخرفة (Tone)"),
  ).toBeNull();

  createView.unmount();

  const decoration = {
    ...frame,
    id: "22222222-2222-4222-8222-222222222222",
    type: "comment_decoration" as const,
    tone: "gold" as const,
  };
  mockAdminTransport((config) => {
    if (config.url === `/media/assets/${decoration.mediaAssetId}`)
      throw rejected(config, 404, "NOT_FOUND");
    if (config.url === `/admin/gifts/designs/${decoration.id}`)
      return wire(config, decoration);
    throw new Error(`Unexpected request ${config.url ?? ""}`);
  });

  render(
    <AdminGiftDialog
      isOpen
      giftId={decoration.id}
      onClose={() => {}}
      onSaved={() => {}}
    />,
    { wrapper },
  );
  await screen.findByDisplayValue(decoration.name);
  const editDialog = screen.getByRole("dialog");
  const editForm = editDialog.querySelector("form");
  expect(editForm).toHaveClass(styles["modalForm"] ?? "");
  expect(
    editForm?.querySelector(`.${styles["modalBody"] ?? ""}`),
  ).not.toBeNull();
  expect(
    within(editDialog).queryByText("اللون المميز (Accent Color)"),
  ).toBeNull();
  expect(within(editDialog).queryByLabelText("رمز اللون المميز")).toBeNull();
  expect(within(editDialog).queryByLabelText("نبرة الزخرفة (Tone)")).toBeNull();
});
