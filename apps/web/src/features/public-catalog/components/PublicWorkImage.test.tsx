import { QueryClient } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { publicCatalogKeys } from "../hooks/public-catalog.keys";
import { PublicCardArtworkGate } from "./PublicCardArtworkGate";
import { PublicWorkImage } from "./PublicWorkImage";
import {
  imageBoundary,
  imageResponse,
  queryWrapper,
} from "./public-image.test-helper";

const clients: QueryClient[] = [];
afterEach(() => {
  for (const client of clients.splice(0)) client.clear();
  vi.unstubAllGlobals();
});
describe("public image identity and Blob lifetime", () => {
  it.each(["other-work", "background"] as const)(
    "removes old decoded bytes while %s is pending",
    async (next) => {
      imageBoundary();
      vi.stubGlobal("fetch", (request: Request) =>
        request.url.endsWith("/first/cover")
          ? Promise.resolve(imageResponse())
          : new Promise(() => {}),
      );
      const revoke = vi.spyOn(URL, "revokeObjectURL");
      const client = new QueryClient();
      clients.push(client);
      const { rerender } = render(
        <PublicWorkImage slug="first" alt="First Work" />,
        { wrapper: queryWrapper(client) },
      );
      await waitFor(() =>
        expect(screen.getByRole("img")).toHaveAttribute(
          "src",
          "blob:synthetic-public-image",
        ),
      );
      rerender(
        <PublicWorkImage
          slug={next === "other-work" ? "second" : "first"}
          kind={next === "background" ? "background" : "cover"}
          alt="New identity"
        />,
      );
      expect(
        screen.getByRole("img", { name: "New identity" }),
      ).not.toHaveAttribute("src");
      expect(revoke).toHaveBeenCalledWith("blob:synthetic-public-image");
    },
  );
  it("clears the imperative src when the same resource cache is reset", async () => {
    imageBoundary();
    let ready = true;
    vi.stubGlobal("fetch", () =>
      ready ? Promise.resolve(imageResponse()) : new Promise(() => {}),
    );
    const client = new QueryClient();
    clients.push(client);
    render(<PublicWorkImage slug="first" alt="First Work" />, {
      wrapper: queryWrapper(client),
    });
    await waitFor(() =>
      expect(screen.getByRole("img")).toHaveAttribute(
        "src",
        "blob:synthetic-public-image",
      ),
    );
    ready = false;
    act(() => {
      void client.resetQueries({
        queryKey: publicCatalogKeys.image("first", "cover"),
        exact: true,
      });
    });
    await waitFor(() =>
      expect(screen.getByRole("img")).not.toHaveAttribute("src"),
    );
  });
  it("defers an off-screen card API read until it approaches the viewport", async () => {
    imageBoundary();
    let reveal: () => void = () => {
      throw new Error("Observer was not attached");
    };
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(
          callback: (entries: { isIntersecting: boolean }[]) => void,
        ) {
          reveal = () => {
            callback([{ isIntersecting: true }]);
          };
        }
        observe() {}
        disconnect() {}
      },
    );
    const request = vi.fn(() => Promise.resolve(imageResponse()));
    vi.stubGlobal("fetch", request);
    const client = new QueryClient();
    clients.push(client);
    render(<PublicWorkImage slug="off-screen" alt="Off-screen Work" />, {
      wrapper: queryWrapper(client),
    });
    expect(request).not.toHaveBeenCalled();
    act(() => {
      reveal();
    });
    await waitFor(() =>
      expect(screen.getByRole("img")).toHaveAttribute(
        "src",
        "blob:synthetic-public-image",
      ),
    );
    expect(request).toHaveBeenCalledTimes(1);
  });

  it("activates and recovers a cached error when a lazy card remounts into view", async () => {
    imageBoundary();
    vi.stubGlobal("fetch", () =>
      Promise.resolve(new Response("{}", { status: 503 })),
    );
    const client = new QueryClient();
    clients.push(client);
    const first = render(
      <PublicWorkImage slug="cached-failure" alt="Work" retryable={false} />,
      { wrapper: queryWrapper(client) },
    );
    await screen.findByText("تعذّر تحميل الصورة");
    first.unmount();
    let reveal: () => void = () => {
      throw new Error("Observer was not attached");
    };
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(
          callback: (entries: { isIntersecting: boolean }[]) => void,
        ) {
          reveal = () => {
            callback([{ isIntersecting: true }]);
          };
        }
        observe() {}
        disconnect() {}
      },
    );
    const fetch = vi.fn(() => Promise.resolve(imageResponse()));
    vi.stubGlobal("fetch", fetch);
    render(
      <PublicWorkImage slug="cached-failure" alt="Work" retryable={false} />,
      { wrapper: queryWrapper(client) },
    );
    expect(fetch).not.toHaveBeenCalled();
    act(() => {
      reveal();
    });
    await waitFor(() =>
      expect(screen.getByRole("img")).toHaveAttribute(
        "src",
        "blob:synthetic-public-image",
      ),
    );
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("shares an in-flight and a completed Home rendition while a card still observes it", async () => {
    imageBoundary();
    const firstResponse = Promise.withResolvers<Response>();
    const request = vi
      .fn()
      .mockReturnValueOnce(firstResponse.promise)
      .mockImplementation(() => Promise.resolve(imageResponse()));
    vi.stubGlobal("fetch", request);
    const client = new QueryClient();
    clients.push(client);
    const pair = (extra: string) => (
      <PublicCardArtworkGate.Provider value={true}>
        <PublicWorkImage
          slug="shared"
          kind="cover-card"
          alt="Trending"
          loading="eager"
        />
        <PublicWorkImage
          key={extra}
          slug="shared"
          kind="cover-card"
          alt={extra}
          loading="eager"
        />
      </PublicCardArtworkGate.Provider>
    );
    const wrapper = queryWrapper(client);
    const view = render(pair("Latest releases"), { wrapper });
    await waitFor(() => {
      expect(request).toHaveBeenCalledTimes(1);
    });
    firstResponse.resolve(imageResponse());
    await waitFor(() =>
      expect(
        screen.getByRole("img", { name: "Latest releases" }),
      ).toHaveAttribute("src"),
    );
    view.rerender(pair("Suggestions"));
    await waitFor(() =>
      expect(screen.getByRole("img", { name: "Suggestions" })).toHaveAttribute(
        "src",
      ),
    );
    expect(request).toHaveBeenCalledTimes(1);
    view.unmount();
    await waitFor(() => {
      expect(
        client.getQueryData(publicCatalogKeys.image("shared", "cover-card")),
      ).toBeUndefined();
    });
    render(pair("New visit"), { wrapper });
    await waitFor(() =>
      expect(screen.getByRole("img", { name: "New visit" })).toHaveAttribute(
        "src",
      ),
    );
    expect(request).toHaveBeenCalledTimes(2);
  });
});
