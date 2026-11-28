import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { GiftType } from "@fury/contracts";

import { appearanceApi } from "@/features/account/api/appearance.api";
import { AppearanceSettings } from "./AppearanceSettings";
import { AUTH_SESSION_QUERY_KEY } from "@/features/auth/hooks/auth.hooks";
import { rotateAuthGeneration } from "@/features/auth/hooks/auth.session-generation";
import {
  account,
  personalTestClient,
} from "@/features/auth/hooks/personal-scope.test-helper";
import { ContractRequestError } from "@/services/api/contract-request";

const defaults = {
  avatar: { assetId: null, version: 0 },
  avatarRendition: null,
  selections: {
    avatarFrame: { designId: null as string | null, version: 0 },
    commentDecoration: { designId: null as string | null, version: 0 },
  },
};
const inventory = (kind: GiftType, ids: string[]) => ({
  selections: defaults.selections,
  items: ids.map((id) => ({
    id,
    label: id,
    description: "تصميم",
    kind,
    availability: "available" as const,
    tone: null,
    accentColor: null,
    version: 0,
    thumbnail: {
      designId: id,
      purpose: "thumbnail" as const,
      width: 48,
      height: 48,
      version: 0,
    },
  })),
  pagination: {
    page: 1,
    limit: 25,
    total: ids.length,
    totalPages: 1,
    hasNextPage: false,
    hasPreviousPage: false,
  },
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("AppearanceSettings autosave", () => {
  it("serializes rapid frame choices, commits decoration independently, and retires a reply after switching accounts", async () => {
    rotateAuthGeneration();
    const { client, wrapper } = personalTestClient("reader-a");
    const first =
      Promise.withResolvers<
        Awaited<ReturnType<typeof appearanceApi.setSelection>>
      >();
    const next =
      Promise.withResolvers<
        Awaited<ReturnType<typeof appearanceApi.setSelection>>
      >();
    const decoration =
      Promise.withResolvers<
        Awaited<ReturnType<typeof appearanceApi.setSelection>>
      >();
    const oldAccount =
      Promise.withResolvers<
        Awaited<ReturnType<typeof appearanceApi.setSelection>>
      >();
    let server = structuredClone(defaults);
    vi.spyOn(appearanceApi, "read").mockImplementation(() =>
      Promise.resolve(server),
    );
    vi.spyOn(appearanceApi, "owned").mockImplementation((kind) =>
      Promise.resolve(
        inventory(
          kind,
          kind === "avatar_frame"
            ? client.getQueryData<{ user: { id: string } }>(
                AUTH_SESSION_QUERY_KEY,
              )?.user.id === "reader-a"
              ? ["Frame One", "Frame Two"]
              : ["Reader B frame"]
            : ["Decoration One"],
        ),
      ),
    );
    const write = vi
      .spyOn(appearanceApi, "setSelection")
      .mockImplementationOnce(() => first.promise)
      .mockImplementationOnce(() => decoration.promise)
      .mockImplementationOnce(() => next.promise)
      .mockImplementationOnce(() => oldAccount.promise);
    render(<AppearanceSettings />, { wrapper });
    fireEvent.click(await screen.findByRole("radio", { name: /Frame One/ }));
    await waitFor(() => {
      expect(write).toHaveBeenCalledTimes(1);
    });
    fireEvent.click(screen.getByRole("radio", { name: /Frame Two/ }));
    fireEvent.click(screen.getByRole("radio", { name: /Decoration One/ }));
    await waitFor(() => {
      expect(write).toHaveBeenCalledTimes(2);
    });
    expect(write.mock.calls[1]?.[0]).toBe("comment_decoration");

    server = {
      ...server,
      selections: {
        ...server.selections,
        commentDecoration: { designId: "Decoration One", version: 1 },
      },
    };
    act(() => {
      decoration.resolve({
        kind: "comment_decoration",
        ...server.selections.commentDecoration,
      });
    });
    server = {
      ...server,
      selections: {
        ...server.selections,
        avatarFrame: { designId: "Frame One", version: 1 },
      },
    };
    act(() => {
      first.resolve({ kind: "avatar_frame", ...server.selections.avatarFrame });
    });
    await waitFor(() => {
      expect(write.mock.calls[2]?.[1]).toEqual({
        designId: "Frame Two",
        expectedVersion: 1,
      });
    });
    expect(screen.getByRole("radio", { name: /Frame Two/ })).toBeChecked();
    server = {
      ...server,
      selections: {
        ...server.selections,
        avatarFrame: { designId: "Frame Two", version: 2 },
      },
    };
    act(() => {
      next.resolve({ kind: "avatar_frame", ...server.selections.avatarFrame });
    });

    fireEvent.click(screen.getByRole("radio", { name: /Frame One/ }));
    await waitFor(() => {
      expect(write).toHaveBeenCalledTimes(4);
    });
    act(() => {
      server = structuredClone(defaults);
      rotateAuthGeneration();
      client.setQueryData(AUTH_SESSION_QUERY_KEY, account("reader-b"));
      oldAccount.resolve({
        kind: "avatar_frame",
        designId: "Frame One",
        version: 3,
      });
    });
    expect(
      await screen.findByRole("radio", { name: /Reader B frame/ }),
    ).not.toBeChecked();
    expect(screen.queryByRole("radio", { name: /Frame One/ })).toBeNull();
    expect(write.mock.calls[3]?.[2].aborted).toBe(true);
  });

  it("keeps a confirmed decoration when a frame grant disappears during save", async () => {
    rotateAuthGeneration();
    const { wrapper } = personalTestClient("reader-a");
    const status = {
      ...defaults,
      selections: {
        ...defaults.selections,
        commentDecoration: { designId: "Decoration One", version: 2 },
      },
    };
    vi.spyOn(appearanceApi, "read").mockResolvedValue(status);
    vi.spyOn(appearanceApi, "owned").mockImplementation((kind) =>
      Promise.resolve(
        inventory(
          kind,
          kind === "avatar_frame" ? ["Frame One"] : ["Decoration One"],
        ),
      ),
    );
    vi.spyOn(appearanceApi, "setSelection").mockRejectedValue(
      new ContractRequestError("GIFT_INELIGIBLE", 409),
    );
    render(<AppearanceSettings />, { wrapper });
    fireEvent.click(await screen.findByRole("radio", { name: /Frame One/ }));
    expect(await screen.findByText(/لم يعد هذا التصميم متاحًا/)).toBeVisible();
    expect(screen.getByRole("radio", { name: /بلا إطار/ })).toBeChecked();
    expect(screen.getByRole("radio", { name: /Decoration One/ })).toBeChecked();
  });

  it("re-reads a stale version and retries the current explicit choice once", async () => {
    rotateAuthGeneration();
    const { wrapper } = personalTestClient("reader-a");
    const read = vi.spyOn(appearanceApi, "read").mockResolvedValue(defaults);
    vi.spyOn(appearanceApi, "owned").mockImplementation((kind) =>
      Promise.resolve(
        inventory(kind, kind === "avatar_frame" ? ["Frame One"] : []),
      ),
    );
    const write = vi.spyOn(appearanceApi, "setSelection");
    write.mockImplementationOnce(() => {
      read.mockResolvedValue({
        ...defaults,
        selections: {
          ...defaults.selections,
          avatarFrame: { designId: null, version: 2 },
        },
      });
      return Promise.reject(new ContractRequestError("VERSION_CONFLICT", 409));
    });
    write.mockResolvedValueOnce({
      kind: "avatar_frame",
      designId: "Frame One",
      version: 3,
    });
    render(<AppearanceSettings />, { wrapper });
    fireEvent.click(await screen.findByRole("radio", { name: /Frame One/ }));
    await waitFor(() => {
      expect(write).toHaveBeenCalledTimes(2);
    });
    expect(write.mock.calls.map(([, input]) => input)).toEqual([
      { designId: "Frame One", expectedVersion: 0 },
      { designId: "Frame One", expectedVersion: 2 },
    ]);
  });
  it("commits the already queued frame after the Settings screen unmounts", async () => {
    rotateAuthGeneration();
    const { wrapper } = personalTestClient("reader-a");
    const server = structuredClone(defaults);
    const acknowledgment =
      Promise.withResolvers<
        Awaited<ReturnType<typeof appearanceApi.setSelection>>
      >();
    vi.spyOn(appearanceApi, "read").mockImplementation(() =>
      Promise.resolve(server),
    );
    vi.spyOn(appearanceApi, "owned").mockImplementation((kind) =>
      Promise.resolve(
        inventory(
          kind,
          kind === "avatar_frame" ? ["Frame One", "Frame Two"] : [],
        ),
      ),
    );
    const write = vi
      .spyOn(appearanceApi, "setSelection")
      .mockImplementationOnce(() => {
        server.selections.avatarFrame = { designId: "Frame One", version: 1 };
        return acknowledgment.promise;
      })
      .mockImplementationOnce((kind, input) => {
        const saved = { designId: input.designId, version: 2 };
        server.selections.avatarFrame = saved;
        return Promise.resolve({ kind, ...saved });
      });
    const view = render(<AppearanceSettings />, { wrapper });
    fireEvent.click(await screen.findByRole("radio", { name: /Frame One/ }));
    await waitFor(() => {
      expect(write).toHaveBeenCalledTimes(1);
    });
    fireEvent.click(screen.getByRole("radio", { name: /Frame Two/ }));
    view.rerender(<h1>لوحة الحساب</h1>);
    expect(screen.getByRole("heading", { name: "لوحة الحساب" })).toBeVisible();
    await act(async () => {
      acknowledgment.resolve({
        kind: "avatar_frame",
        designId: "Frame One",
        version: 1,
      });
      await acknowledgment.promise;
    });
    await waitFor(() => {
      expect(write).toHaveBeenCalledWith(
        "avatar_frame",
        { designId: "Frame Two", expectedVersion: 1 },
        expect.any(AbortSignal),
      );
    });
    view.rerender(<AppearanceSettings />);
    expect(
      await screen.findByRole("radio", { name: /Frame Two/ }),
    ).toBeChecked();
  });
});
