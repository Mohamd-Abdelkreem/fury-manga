import {
  advertisingSettingsResponseSchema,
  updateAdvertisingSettingsInputSchema,
  type AdvertisingSettings,
  type UpdateAdvertisingSettingsInput,
} from "@fury/contracts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { AxiosError, type InternalAxiosRequestConfig } from "axios";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { apiClient } from "@/services/api/api-client";
import { AdminDataProvider } from "../../context/admin-context";
import { AdminAds } from "./AdminAds";

vi.mock("@/features/auth/hooks/auth.hooks", () => ({
  authSessionIsCurrent: () => true,
  useSession: () => ({
    isError: false,
    data: {
      user: {
        id: "advertising-admin",
        role: "ADMIN",
        status: "ACTIVE",
        emailVerifiedAt: "2026-11-30T09:00:00Z",
      },
    },
  }),
}));

const initial: AdvertisingSettings = {
  previewAvailable: true,
  bannerEnabled: false,
  mangaBannerEnabled: false,
  storiesBannerEnabled: false,
  pushEnabled: false,
  interstitialEnabled: false,
  popunderEnabled: false,
  pushMinutes: 10,
  interstitialMinutes: 20,
  popunderMinutes: 30,

  globalEnabled: false,
  homeBannerEnabled: false,
  version: 3,
  updatedAt: "2026-11-30T09:00:00.000Z",
  providerStatus: "unavailable",
};
const changedAt = "2026-11-30T09:01:00.000Z";
const successTitle = "تم حفظ إعدادات الإعلانات";
const globalOff = "تفعيل الإعلانات العامة";
const globalOn = "تعطيل الإعلانات العامة";
const clientAdapter = apiClient.defaults.adapter;
let client: QueryClient;
let saved: AdvertisingSettings;
let writes: UpdateAdvertisingSettingsInput[];
let failNextWrite: boolean;
let waitForWrite: Promise<unknown> | undefined;

function response(
  config: InternalAxiosRequestConfig,
  status: number,
  body: unknown,
) {
  return { config, status, statusText: "", headers: {}, data: body };
}

function failedResponse(
  config: InternalAxiosRequestConfig,
  status: number,
  code: string,
) {
  return new AxiosError(
    "Test request failed",
    undefined,
    config,
    undefined,
    response(config, status, {
      success: false,
      statusCode: status,
      code,
      message: "The test request failed.",
      requestId: "ads-test",
      timestamp: changedAt,
      path: "/api/v1/admin/ads",
    }),
  );
}

beforeEach(() => {
  client = new QueryClient();
  saved = initial;
  writes = [];
  failNextWrite = false;
  waitForWrite = undefined;
  apiClient.defaults.adapter = async (config) => {
    if (config.url !== "/admin/ads") throw new Error("Unexpected request");
    if (config.method === "patch") {
      const input = updateAdvertisingSettingsInputSchema.parse(
        JSON.parse(String(config.data)),
      );
      writes.push(input);
      await waitForWrite;
      if (failNextWrite) {
        failNextWrite = false;
        throw failedResponse(config, 503, "SERVICE_UNAVAILABLE");
      }
      if (input.expectedVersion !== saved.version)
        throw failedResponse(config, 409, "VERSION_CONFLICT");
      saved = {
        ...saved,
        ...("minutes" in input
          ? { [input.key]: input.minutes }
          : input.key === "global"
            ? { globalEnabled: input.enabled }
            : { homeBannerEnabled: input.enabled }),
        version: saved.version + 1,
        updatedAt: changedAt,
      };
    }
    return response(
      config,
      200,
      advertisingSettingsResponseSchema.parse({
        success: true,
        statusCode: 200,
        message: "OK",
        data: saved,
        path: "/api/v1/admin/ads",
        requestId: "ads-test",
        timestamp: changedAt,
      }),
    );
  };
});

afterEach(() => {
  if (clientAdapter !== undefined) apiClient.defaults.adapter = clientAdapter;
  client.clear();
});

function renderAds() {
  return render(
    <QueryClientProvider client={client}>
      <AdminDataProvider>
        <AdminAds />
      </AdminDataProvider>
    </QueryClientProvider>,
  );
}

function homeCard() {
  const article = screen
    .getByRole("heading", { name: "بانر الصفحة الرئيسية" })
    .closest("article");
  if (article === null) throw new Error("Missing Home banner settings");
  return within(article);
}

async function confirmGlobalEnable() {
  fireEvent.click(await screen.findByRole("button", { name: globalOff }));
  const dialog = screen.getByRole("dialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "تفعيل الآن" }));
}

describe("AdminAds", () => {
  it("shows the three approved placements and records a confirmed global save and server update time", async () => {
    const pending = Promise.withResolvers<undefined>();
    waitForWrite = pending.promise;
    renderAds();
    await screen.findByRole("button", { name: globalOff });
    expect(screen.getByText("بانر الصفحة الرئيسية")).toBeInTheDocument();
    expect(screen.getByText("بانر قائمة المانجا")).toBeInTheDocument();
    expect(screen.getByText("Adsterra")).toBeInTheDocument();
    expect(screen.queryByText(/نقاط|بوب|عتبة|script/i)).not.toBeInTheDocument();
    expect(screen.getAllByText("728 × 90")).toHaveLength(3);

    await confirmGlobalEnable();
    await waitFor(() => {
      expect(writes).toEqual([
        { key: "global", enabled: true, expectedVersion: 3 },
      ]);
    });
    expect(screen.getByRole("button", { name: globalOff })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    expect(screen.queryByText(successTitle)).not.toBeInTheDocument();
    pending.resolve(undefined);
    expect(await screen.findByText(successTitle)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: globalOn })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(document.querySelector("time")).toHaveAttribute(
      "datetime",
      changedAt,
    );
  });

  it("keeps the confirmed Home switch after a failed write and offers refresh before retry", async () => {
    failNextWrite = true;
    renderAds();
    fireEvent.click(
      await homeCard().findByRole("button", { name: "تفعيل الموضع" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "تعذر تأكيد حفظ إعدادات الإعلانات",
    );
    expect(
      homeCard().getByRole("button", { name: "تفعيل الموضع" }),
    ).toHaveAttribute("aria-pressed", "false");
    expect(screen.queryByText(successTitle)).not.toBeInTheDocument();
    expect(writes).toEqual([
      { key: "home-banner", enabled: true, expectedVersion: 3 },
    ]);
    fireEvent.click(screen.getByRole("button", { name: "تحديث الحالة" }));
    const enable = homeCard().getByRole("button", { name: "تفعيل الموضع" });
    await waitFor(() => expect(enable).toBeEnabled());
    fireEvent.click(enable);
    expect(await screen.findByText(successTitle)).toBeInTheDocument();
    expect(
      homeCard().getByRole("button", { name: "تعطيل الموضع" }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  it("rejects a stale global confirmation and refreshes to the other admin's latest saved settings", async () => {
    renderAds();
    fireEvent.click(await screen.findByRole("button", { name: globalOff }));
    saved = {
      ...initial,
      homeBannerEnabled: true,
      version: 4,
      updatedAt: changedAt,
    };
    fireEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "تفعيل الآن",
      }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "تغيّرت إعدادات الإعلانات",
    );
    expect(
      await homeCard().findByRole("button", { name: "تعطيل الموضع" }),
    ).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: globalOff })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    expect(screen.queryByText(successTitle)).not.toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: globalOff })).toBeEnabled(),
    );
    await confirmGlobalEnable();
    expect(await screen.findByText(successTitle)).toBeInTheDocument();
    expect(writes.map((write) => write.expectedVersion)).toEqual([3, 4]);
  });

  it("shows the local placement preview with delivery off and without a save", async () => {
    renderAds();
    await screen.findByRole("button", { name: globalOff });
    fireEvent.click(homeCard().getByRole("button", { name: "معاينة الموضع" }));
    expect(screen.getByText("معاينة غير منشورة")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: globalOff })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    expect(
      homeCard().getByRole("button", { name: "تفعيل الموضع" }),
    ).toHaveAttribute("aria-pressed", "false");
    expect(writes).toEqual([]);
  });

  it("previews the shared non-blocking ad-block message", async () => {
    renderAds();
    await screen.findByRole("button", { name: globalOff });
    fireEvent.click(
      screen.getByRole("button", { name: /معاينة تنبيه مانع الإعلانات/ }),
    );
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("ساعد في دعم Fury")).toBeInTheDocument();
    expect(
      within(dialog).getByRole("button", { name: "إعادة الفحص" }),
    ).toBeInTheDocument();
    const [closeButton] = within(dialog).getAllByRole("button", {
      name: "إغلاق المعاينة",
    });
    if (closeButton === undefined)
      throw new Error("Missing preview close button");
    fireEvent.click(closeButton);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

it("rejects an invalid interval and saves a valid replacement with the reviewed version", async () => {
  renderAds();
  await screen.findByRole("button", { name: globalOff });
  const card = screen.getByText("In-Page Push").closest("article");
  if (!card) throw new Error("Missing push settings");
  const input = within(card).getByRole("spinbutton");
  const button = within(card).getByRole("button", { name: "حفظ الفاصل" });
  fireEvent.change(input, { target: { value: "0" } });
  expect(button).toBeDisabled();
  expect(input).toHaveAttribute("aria-invalid", "true");
  fireEvent.change(input, { target: { value: "17" } });
  fireEvent.click(button);
  await screen.findByText(successTitle);
  expect(writes).toEqual([
    { key: "pushMinutes", minutes: 17, expectedVersion: 3 },
  ]);
  expect(within(card).getByRole("spinbutton")).toHaveValue(17);
});
