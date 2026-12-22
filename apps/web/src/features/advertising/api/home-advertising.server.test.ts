import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { publicSuccessFixture } from "@/features/public-catalog/api/public-catalog.test-helper";
import { readHomeAdPreview } from "./home-advertising.server";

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

describe("Home advertising decision", () => {
  it.each([
    ["local-preview", true],
    ["disabled", false],
    ["unrecognized", false],
  ])(
    "allows only the explicit development preview decision (%s)",
    async (mode, allowed) => {
      const request = vi.fn(() =>
        Promise.resolve(Response.json(publicSuccessFixture({ mode }))),
      );
      vi.stubGlobal("fetch", request);
      expect(await readHomeAdPreview()).toBe(allowed);
      expect(request).toHaveBeenCalledWith(
        "http://localhost:4000/api/v1/advertising/home",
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
    expect(await readHomeAdPreview()).toBe(false);
    expect(await readHomeAdPreview()).toBe(false);
    expect(await readHomeAdPreview()).toBe(false);
  });

  it("keeps production closed even when the API would allow the preview", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const request = vi.fn(() =>
      Promise.resolve(
        Response.json(publicSuccessFixture({ mode: "local-preview" })),
      ),
    );
    vi.stubGlobal("fetch", request);
    expect(await readHomeAdPreview()).toBe(false);
    expect(request).not.toHaveBeenCalled();
  });
});
