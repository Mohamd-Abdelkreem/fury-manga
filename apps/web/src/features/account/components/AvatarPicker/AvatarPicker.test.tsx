import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { appearanceApi } from "@/features/account/api/appearance.api";
import { appearanceKey } from "@/features/account/hooks/appearance.hooks";
import { ContractRequestError } from "@/services/api/contract-request";
import {
  getAuthGeneration,
  rotateAuthGeneration,
} from "@/features/auth/hooks/auth.session-generation";
import { account } from "@/features/auth/hooks/personal-scope.test-helper";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AvatarPicker } from "./AvatarPicker";

const mediaApiMock = vi.hoisted(() => ({
  upload: vi.fn(),
  getAttempt: vi.fn(),
  readContent: vi.fn(),
  readAppearance: vi.fn(),
}));
const revokeObjectUrl = vi.fn();
const sessionMock = vi.hoisted(() => ({ status: "ACTIVE" }));

vi.mock("@/features/auth/hooks/auth.hooks", () => ({
  AUTH_SESSION_QUERY_KEY: ["auth", "session"],
  authSessionIsCurrent: () => true,
  useSession: () => ({
    data: {
      user: {
        id: "11111111-1111-4111-8111-111111111111",
        fullName: "سلمى القارئة",
        role: "USER",
        status: sessionMock.status,
        emailVerifiedAt: "2026-09-23T10:00:00.000Z",
      },
    },
  }),
}));
vi.mock("@/features/media/api/media.api", () => ({
  SafeMediaError: class extends Error {
    constructor(
      readonly code: string,
      readonly statusCode: number,
      readonly requestId: string,
    ) {
      super("safe media error");
    }
  },
  mediaApi: mediaApiMock,
}));

let queryClient: QueryClient;
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
);
const actorId = "11111111-1111-4111-8111-111111111111";
const saved = (assetId: string | null, version: number) => ({
  avatar: { assetId, version },
  avatarRendition: null,
  selections: {
    avatarFrame: { designId: null, version: 0 },
    commentDecoration: { designId: null, version: 0 },
  },
});
const renderPicker = () => render(<AvatarPicker />, { wrapper });

describe("AvatarPicker", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
    rotateAuthGeneration();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    sessionMock.status = "ACTIVE";
    mediaApiMock.readContent.mockResolvedValue(new Blob(["private-avatar"]));
    queryClient.setQueryData(["auth", "session"], account(actorId));
    vi.spyOn(appearanceApi, "read").mockResolvedValue(saved(null, 0));
    vi.spyOn(appearanceApi, "setAvatar").mockResolvedValue({
      assetId: null,
      version: 1,
    });
    URL.createObjectURL = vi
      .fn()
      .mockReturnValueOnce("blob:temporary-avatar")
      .mockReturnValue("blob:accepted-avatar");
    URL.revokeObjectURL = revokeObjectUrl;
  });

  it("previews once, recovers a lost binding acknowledgement, and clears the confirmed avatar", async () => {
    const upload = Promise.withResolvers<{ id: string }>();
    mediaApiMock.upload.mockReturnValueOnce(upload.promise);
    const read = vi.mocked(appearanceApi.read);
    const bind = vi.mocked(appearanceApi.setAvatar);
    bind.mockRejectedValueOnce(new ContractRequestError("NETWORK_ERROR", 0));
    renderPicker();
    await waitFor(() => {
      expect(read).toHaveBeenCalled();
    });
    const key = appearanceKey({
      actorId,
      revision: getAuthGeneration().revision,
    });
    const input = screen.getByLabelText("اختيار صورة", { selector: "input" });
    const file = new File(["avatar"], "avatar.png", { type: "image/png" });
    fireEvent.change(input, { target: { files: [file] } });
    expect(screen.getByAltText(/معاينة مؤقتة/u)).toHaveAttribute(
      "src",
      "blob:temporary-avatar",
    );
    expect(bind).not.toHaveBeenCalled();

    act(() => {
      upload.resolve({ id: "asset-one" });
    });
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "تعذّر تأكيد حفظ صورة الحساب",
    );
    expect(queryClient.getQueryData(key)).toEqual(saved(null, 0));
    expect(bind.mock.calls[0]?.[0]).toEqual({
      assetId: "asset-one",
      expectedVersion: 0,
    });

    read.mockResolvedValue(saved("asset-one", 1));
    fireEvent.click(
      screen.getByRole("button", { name: "التحقق من نتيجة الرفع" }),
    );
    expect(await screen.findByText("تم حفظ صورة الحساب.")).toBeInTheDocument();
    expect(queryClient.getQueryData(key)).toEqual(saved("asset-one", 1));
    expect(mediaApiMock.upload).toHaveBeenCalledOnce();
    expect(bind).toHaveBeenCalledOnce();

    read.mockResolvedValue(saved(null, 2));
    bind.mockResolvedValueOnce({ assetId: null, version: 2 });
    fireEvent.click(
      screen.getByRole("button", { name: "إزالة الصورة المختارة" }),
    );
    expect(await screen.findByText("أُزيلت صورة الحساب.")).toBeInTheDocument();
    expect(bind.mock.calls[1]?.[0]).toEqual({
      assetId: null,
      expectedVersion: 1,
    });
    expect(revokeObjectUrl).toHaveBeenCalledWith("blob:temporary-avatar");
  });

  it("validates files and enforces an active verified session before upload", () => {
    const { unmount } = renderPicker();
    const input = screen.getByLabelText("اختيار صورة", { selector: "input" });
    fireEvent.change(input, {
      target: {
        files: [new File(["gif"], "avatar.gif", { type: "image/gif" })],
      },
    });
    expect(screen.getByRole("alert")).toHaveTextContent("JPG أو PNG أو WebP");
    const oversized = new File(
      [new Uint8Array(4 * 1024 * 1024 + 1)],
      "avatar.png",
      { type: "image/png" },
    );
    fireEvent.change(input, { target: { files: [oversized] } });
    expect(screen.getByRole("alert")).toHaveTextContent("4 ميجابايت");
    expect(mediaApiMock.upload).not.toHaveBeenCalled();
    unmount();

    sessionMock.status = "SUSPENDED";
    renderPicker();
    expect(screen.getByRole("alert")).toHaveTextContent("يلزم حساب نشط وموثق");
    expect(
      screen.getByLabelText("اختيار صورة", { selector: "input" }),
    ).toBeDisabled();
  });

  it("shows server processing with the temporary preview and aborts the upload", async () => {
    let reportProgress: ((percent: number) => void) | undefined;
    mediaApiMock.upload.mockImplementation(
      (
        _class: unknown,
        _file: unknown,
        _attempt: unknown,
        options: {
          signal: AbortSignal;
          onProgress: (percent: number) => void;
        },
      ) => {
        reportProgress = options.onProgress;
        return new Promise((_resolve, reject) => {
          options.signal.addEventListener("abort", () => {
            reject(new Error("aborted"));
          });
        });
      },
    );
    renderPicker();
    fireEvent.change(
      screen.getByLabelText("اختيار صورة", { selector: "input" }),
      {
        target: {
          files: [new File(["avatar"], "avatar.png", { type: "image/png" })],
        },
      },
    );
    await waitFor(() => {
      expect(reportProgress).toBeTypeOf("function");
    });
    reportProgress?.(100);
    await waitFor(() => {
      expect(screen.getByRole("status")).toHaveTextContent("اكتمل نقل الملف");
    });
    expect(screen.getByAltText(/معاينة مؤقتة/u)).toHaveAttribute(
      "src",
      "blob:temporary-avatar",
    );
    fireEvent.click(screen.getByRole("button", { name: /إلغاء الرفع/u }));
    await waitFor(() => {
      expect(screen.getByRole("status")).toHaveTextContent(
        "لم تصل نتيجة نهائية",
      );
    });
  });

  it("keeps a rejected candidate visible and retries the same file with a new attempt", async () => {
    mediaApiMock.upload
      .mockRejectedValueOnce(new Error("uncertain"))
      .mockResolvedValueOnce({ id: "asset-two" });
    mediaApiMock.getAttempt.mockResolvedValue({
      state: "rejected",
      assetId: null,
      safeFailureCode: "UPLOAD_INCOMPLETE",
    });
    renderPicker();
    const file = new File(["avatar"], "avatar.png", { type: "image/png" });
    fireEvent.change(
      screen.getByLabelText("اختيار صورة", { selector: "input" }),
      {
        target: { files: [file] },
      },
    );

    fireEvent.click(
      await screen.findByRole("button", { name: "إعادة رفع الصورة المختارة" }),
    );

    expect(screen.getByAltText(/معاينة مؤقتة/u)).toBeVisible();
    await waitFor(() => {
      expect(mediaApiMock.upload).toHaveBeenCalledTimes(2);
    });
    expect(mediaApiMock.upload.mock.calls[1]?.[1]).toBe(file);
    expect(mediaApiMock.upload.mock.calls[1]?.[2]).not.toBe(
      mediaApiMock.upload.mock.calls[0]?.[2],
    );
  });
});
