import { act, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { appearanceApi } from "@/features/account/api/appearance.api";
import { AUTH_SESSION_QUERY_KEY } from "@/features/auth/hooks/auth.hooks";
import { rotateAuthGeneration } from "@/features/auth/hooks/auth.session-generation";
import {
  account,
  personalTestClient,
} from "@/features/auth/hooks/personal-scope.test-helper";

import { AppearanceSettings } from "./AppearanceSettings";

type Inventory = Awaited<ReturnType<typeof appearanceApi.owned>>;
type InventoryItem = Inventory["items"][number];

const currentAppearance = (designId: string | null) => ({
  avatar: { assetId: null, version: 0 },
  avatarRendition: null,
  selections: {
    avatarFrame: { designId, version: 1 },
    commentDecoration: { designId: null, version: 0 },
  },
});
const frame = (
  id: string,
  label: string,
  availability: InventoryItem["availability"] = "available",
): InventoryItem => {
  const common = {
    id,
    label,
    description: "إطار مملوك",
    kind: "avatar_frame" as const,
    version: 0,
    tone: null,
    accentColor: null,
  };
  return availability === "available"
    ? {
        ...common,
        availability,
        thumbnail: {
          designId: id,
          purpose: "thumbnail",
          version: 0,
          width: 48,
          height: 48,
        },
      }
    : { ...common, availability, thumbnail: null };
};
const page = (items: InventoryItem[], number = 1, next = false): Inventory => ({
  selections: currentAppearance(null).selections,
  items,
  pagination: {
    page: number,
    limit: 1,
    total: next || number > 1 ? 2 : items.length,
    totalPages: next || number > 1 ? 2 : 1,
    hasNextPage: next,
    hasPreviousPage: number > 1,
  },
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("AppearanceSettings", () => {
  it("uses the selected frame accent and leaves the ring to the stylesheet", async () => {
    rotateAuthGeneration();
    const { wrapper } = personalTestClient("reader-a");
    vi.spyOn(appearanceApi, "read").mockResolvedValue(
      currentAppearance("worn"),
    );
    vi.spyOn(appearanceApi, "owned").mockImplementation((kind) =>
      Promise.resolve(
        page(
          kind === "avatar_frame"
            ? [{ ...frame("worn", "الإطار البنفسجي"), accentColor: "#6749bc" }]
            : [],
        ),
      ),
    );
    render(<AppearanceSettings />, { wrapper });

    const preview = await screen.findByLabelText(
      "معاينة الصورة، الإطار البنفسجي",
    );
    expect(preview.style.getPropertyValue("--frame-accent")).toBe("#6749bc");
    expect(preview.style.getPropertyValue("--frame-ring")).toBe("");
  });

  it("locates the worn frame on the next page and disables an unavailable design", async () => {
    rotateAuthGeneration();
    const { wrapper } = personalTestClient("reader-a");
    vi.spyOn(appearanceApi, "read").mockResolvedValue(
      currentAppearance("worn"),
    );
    const owned = vi
      .spyOn(appearanceApi, "owned")
      .mockImplementation((kind, number) =>
        Promise.resolve(
          kind === "comment_decoration"
            ? page([])
            : number === 1
              ? page([frame("stopped", "إطار متوقف", "unavailable")], 1, true)
              : page([frame("worn", "الإطار البنفسجي")], 2),
        ),
      );
    render(<AppearanceSettings />, { wrapper });

    expect(
      await screen.findByRole("radio", { name: /الإطار البنفسجي/ }),
    ).toBeChecked();
    expect(screen.getByRole("radio", { name: /إطار متوقف/ })).toBeDisabled();
    expect(await screen.findByText("لا توجد زخارف مملوكة")).toBeVisible();
    expect(owned).toHaveBeenCalledWith(
      "avatar_frame",
      2,
      expect.any(AbortSignal),
    );
  });

  it("drops a slow inventory response after the account changes and distinguishes failure from empty", async () => {
    rotateAuthGeneration();
    const { client, wrapper } = personalTestClient("reader-a");
    const old = Promise.withResolvers<Inventory>();
    const started = Promise.withResolvers<AbortSignal>();
    vi.spyOn(appearanceApi, "read").mockResolvedValue(currentAppearance(null));
    vi.spyOn(appearanceApi, "owned").mockImplementation(
      (kind, _number, signal) => {
        if (kind === "comment_decoration") return Promise.resolve(page([]));
        if (
          client.getQueryData<{ user: { id: string } }>(AUTH_SESSION_QUERY_KEY)
            ?.user.id === "reader-a"
        ) {
          started.resolve(signal);
          return old.promise;
        }
        return Promise.reject(new Error("network"));
      },
    );
    render(<AppearanceSettings />, { wrapper });
    const signal = await started.promise;
    act(() => {
      rotateAuthGeneration();
      client.setQueryData(AUTH_SESSION_QUERY_KEY, account("reader-b"));
      old.resolve(page([frame("private", "إطار الحساب السابق")]));
    });
    const region = within(
      screen.getByRole("region", { name: "إطار صورة الحساب" }),
    );
    expect(await region.findByText(/تعذّر تحميل سجل التصاميم/)).toBeVisible();
    expect(
      region.queryByRole("radio", { name: /إطار الحساب السابق/ }),
    ).toBeNull();
    expect(signal.aborted).toBe(true);
  });
});
