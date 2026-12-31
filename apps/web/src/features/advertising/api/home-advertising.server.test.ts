import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { publicSuccessFixture } from "@/features/public-catalog/api/public-catalog.test-helper";
import { readPreview } from "./home-advertising.server";

vi.mock("@/config/server-environment", () => ({
  getServerEnvironment: () => ({
    SERVER_API_URL: "http://localhost:4000/api/v1",
  }),
}));

beforeEach(() => {
  vi.stubEnv("NODE_ENV", "development");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const disabled = {
  banner: false,
  push: null,
  interstitial: null,
  popunder: null,
};
const home = { ...disabled, banner: true };
const approved = { home, work: disabled, manga: disabled, stories: disabled };
describe("Home advertising decision", () => {
  it.each([
    [approved, home],
    [null, null],
    [{ ...approved, secret: "unexpected" }, null],
  ] as const)(
    "allows only the explicit development preview decision (%s)",
    async (mode, allowed) => {
      const request = vi.fn(() =>
        Promise.resolve(Response.json(publicSuccessFixture(mode))),
      );
      vi.stubGlobal("fetch", request);
      expect(await readPreview("home")).toEqual(allowed);
      expect(request).toHaveBeenCalledWith(
        "http://localhost:4000/api/v1/advertising/preview",
        expect.objectContaining({
          cache: "no-store",
          credentials: "omit",
          redirect: "error",
        }),
      );
    },
  );

  it("omits the slot on an unavailable decision service or an invalid response", async () => {
    const request = vi
      .fn()
      .mockRejectedValueOnce(new TypeError("Connection unavailable"))
      .mockResolvedValueOnce(new Response("{}", { status: 503 }))
      .mockResolvedValueOnce(new Response("Not JSON"));
    vi.stubGlobal("fetch", request);
    expect(await readPreview("home")).toBeNull();
    expect(await readPreview("home")).toBeNull();
    expect(await readPreview("home")).toBeNull();
  });

  it("keeps production closed even when the API would allow the preview", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const request = vi.fn(() =>
      Promise.resolve(Response.json(publicSuccessFixture(approved))),
    );
    vi.stubGlobal("fetch", request);
    expect(await readPreview("home")).toBeNull();
    expect(request).not.toHaveBeenCalled();
  });
});
