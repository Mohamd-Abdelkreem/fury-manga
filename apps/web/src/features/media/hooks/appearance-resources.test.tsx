import { act, render, screen, waitFor } from "@testing-library/react";
import { AxiosError, AxiosHeaders, type AxiosAdapter } from "axios";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AUTH_SESSION_QUERY_KEY } from "@/features/auth/hooks/auth.hooks";
import { rotateAuthGeneration } from "@/features/auth/hooks/auth.session-generation";
import { personalTestClient } from "@/features/auth/hooks/personal-scope.test-helper";
import { apiClient } from "@/services/api/api-client";

import { mediaApi, SafeMediaError } from "../api/media.api";
import { useAppearanceResourceState } from "./use-appearance-resource";

function Consumer({ label, path }: { label: string; path: string }) {
  const { url, settled } = useAppearanceResourceState(path);
  return (
    <output aria-label={label} aria-busy={!settled}>
      {url}
    </output>
  );
}

it("shares one read, retains the surviving consumer and revokes the URL on logout", async () => {
  rotateAuthGeneration();
  const { client, wrapper } = personalTestClient("reader-one");
  const response = Promise.withResolvers<Blob>();
  const pending = Promise.withResolvers<Blob>();
  const read = vi
    .spyOn(mediaApi, "readAppearance")
    .mockImplementation((path) =>
      path === "/avatar" ? response.promise : pending.promise,
    );
  const createObjectUrl = vi.fn().mockReturnValue("blob:current-avatar");
  URL.createObjectURL = createObjectUrl;
  const revokeObjectUrl = vi.fn();
  URL.revokeObjectURL = revokeObjectUrl;
  const view = render(
    <>
      <Consumer label="A" path="/avatar" />
      <Consumer label="B" path="/avatar" />
    </>,
    { wrapper },
  );
  expect(read).toHaveBeenCalledTimes(1);
  view.rerender(
    <>
      <Consumer label="A" path="/avatar" />
      <Consumer label="C" path="/pending" />
    </>,
  );
  act(() => {
    response.resolve(new Blob(["avatar"], { type: "image/png" }));
  });
  await waitFor(() =>
    expect(screen.getByLabelText("A")).toHaveTextContent("blob:current-avatar"),
  );
  expect(revokeObjectUrl).not.toHaveBeenCalled();
  act(() => {
    rotateAuthGeneration();
    client.setQueryData(AUTH_SESSION_QUERY_KEY, null);
  });
  expect(screen.getByLabelText("A")).toBeEmptyDOMElement();
  expect(revokeObjectUrl).toHaveBeenCalledWith("blob:current-avatar");
  expect(read.mock.calls[1]?.[2].aborted).toBe(true);
  await act(async () => {
    pending.resolve(new Blob(["obsolete"], { type: "image/png" }));
    await pending.promise;
  });
  expect(createObjectUrl).toHaveBeenCalledTimes(1);
  vi.restoreAllMocks();
});

describe("busy appearance reads", () => {
  const image = new Blob(["appearance"], { type: "image/png" });
  const busy = new SafeMediaError("MEDIA_PROCESSING_BUSY", 503, "busy-read");
  const path = "/users/me/appearance/inventory/design/rendition";
  const defaultAdapter = apiClient.defaults.adapter;
  const createObjectUrl = vi.fn(() => "blob:recovered-appearance");

  const advanceTime = async (milliseconds: number) => {
    await act(async () => vi.advanceTimersByTimeAsync(milliseconds));
  };

  beforeEach(() => {
    rotateAuthGeneration();
    vi.useFakeTimers();
    createObjectUrl.mockClear();
    URL.createObjectURL = createObjectUrl;
    URL.revokeObjectURL = vi.fn();
  });

  afterEach(() => {
    if (defaultAdapter !== undefined)
      apiClient.defaults.adapter = defaultAdapter;
    vi.useRealTimers();
  });

  it("retries a 503 MEDIA_PROCESSING_BUSY JSON blob from the binary transport", async () => {
    const { wrapper } = personalTestClient("reader-one");
    const read = vi.spyOn(mediaApi, "readAppearance");
    const adapter = vi.fn<AxiosAdapter>();
    adapter.mockImplementationOnce((config) =>
      Promise.reject(
        new AxiosError(
          "Image processing capacity is busy.",
          "ERR_BAD_RESPONSE",
          config,
          undefined,
          {
            config,
            headers: new AxiosHeaders({ "Content-Type": "application/json" }),
            status: 503,
            statusText: "Service Unavailable",
            data: new Blob(
              [
                JSON.stringify({
                  success: false,
                  statusCode: 503,
                  code: "MEDIA_PROCESSING_BUSY",
                  message: "Image processing capacity is busy.",
                  requestId: "busy-read",
                  timestamp: "2026-11-28T09:00:00.000Z",
                  path: `/api/v1${path}`,
                }),
              ],
              { type: "application/json" },
            ),
          },
        ),
      ),
    );
    adapter.mockImplementation((config) =>
      Promise.resolve({
        config,
        headers: new AxiosHeaders({ "Content-Type": image.type }),
        status: 200,
        statusText: "OK",
        data: image,
      }),
    );
    apiClient.defaults.adapter = adapter;
    render(<Consumer label="design" path={path} />, { wrapper });

    await advanceTime(0);
    expect(adapter.mock.calls[0]?.[0]).toMatchObject({
      responseType: "blob",
      url: path,
    });
    await expect(read.mock.results[0]?.value).rejects.toMatchObject({
      statusCode: 503,
      code: "MEDIA_PROCESSING_BUSY",
      requestId: "busy-read",
    });
    expect(screen.getByLabelText("design")).toHaveAttribute(
      "aria-busy",
      "true",
    );
    expect(adapter).toHaveBeenCalledTimes(1);

    await advanceTime(500);
    expect(adapter).toHaveBeenCalledTimes(2);
    expect(screen.getByLabelText("design")).toHaveTextContent(
      "blob:recovered-appearance",
    );
  });

  it("staggers different resources and stops after four increasingly delayed retries", async () => {
    const { wrapper } = personalTestClient("reader-one");
    vi.spyOn(Math, "random")
      .mockReturnValue(0)
      .mockReturnValueOnce(0)
      .mockReturnValueOnce(0.8);
    const attempts = new Map<string, number[]>();
    vi.spyOn(mediaApi, "readAppearance").mockImplementation((route) => {
      const timestamps = attempts.get(route) ?? [];
      timestamps.push(Date.now());
      attempts.set(route, timestamps);
      return Promise.reject(busy);
    });
    const alternate = `${path}?purpose=display`;
    render(
      <>
        <Consumer label="thumbnail" path={path} />
        <Consumer label="preview" path={alternate} />
      </>,
      { wrapper },
    );

    await advanceTime(10_000);
    const thumbnail = attempts.get(path) ?? [];
    const preview = attempts.get(alternate) ?? [];
    expect(thumbnail).toHaveLength(5);
    expect(preview).toHaveLength(5);
    expect(thumbnail[1]).not.toEqual(preview[1]);
    const intervals = thumbnail
      .slice(1)
      .map((time, index) => time - (thumbnail[index] ?? 0));
    expect(intervals[0]).toBeGreaterThan(0);
    expect(intervals).toEqual([...new Set(intervals)].sort((a, b) => a - b));
    for (const label of ["thumbnail", "preview"]) {
      expect(screen.getByLabelText(label)).toHaveAttribute(
        "aria-busy",
        "false",
      );
      expect(screen.getByLabelText(label)).toBeEmptyDOMElement();
    }
  });

  it.each([
    [401, "UNAUTHORIZED"],
    [403, "FORBIDDEN"],
    [404, "NOT_FOUND"],
    [503, "MEDIA_UNAVAILABLE"],
    [500, "MEDIA_PROCESSING_BUSY"],
  ])("keeps the fallback for %i %s without retrying", async (status, code) => {
    const { wrapper } = personalTestClient("reader-one");
    const read = vi
      .spyOn(mediaApi, "readAppearance")
      .mockRejectedValue(new SafeMediaError(code, status, "permanent"));
    render(<Consumer label="design" path={path} />, { wrapper });

    await advanceTime(10_000);
    expect(read).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText("design")).toHaveAttribute(
      "aria-busy",
      "false",
    );
    expect(screen.getByLabelText("design")).toBeEmptyDOMElement();
  });

  it("shares the scheduled retry and delivers it to the remaining consumer", async () => {
    const { wrapper } = personalTestClient("reader-one");
    const read = vi
      .spyOn(mediaApi, "readAppearance")
      .mockRejectedValueOnce(busy)
      .mockResolvedValue(image);
    const view = render(
      <>
        <Consumer key="A" label="A" path={path} />
        <Consumer key="B" label="B" path={path} />
      </>,
      { wrapper },
    );
    await advanceTime(0);
    view.rerender(
      <>
        <Consumer key="A" label="A" path={path} />
      </>,
    );
    expect(read).toHaveBeenCalledTimes(1);
    expect(read.mock.calls[0]?.[2].aborted).toBe(false);

    await advanceTime(500);
    expect(read).toHaveBeenCalledTimes(2);
    expect(screen.getByLabelText("A")).toHaveTextContent(
      "blob:recovered-appearance",
    );
  });

  it.each(["last consumer leaves", "session changes"])(
    "cancels the scheduled retry when the %s",
    async (boundary) => {
      const { client, wrapper } = personalTestClient("reader-one");
      const read = vi
        .spyOn(mediaApi, "readAppearance")
        .mockRejectedValueOnce(busy)
        .mockResolvedValue(image);
      const view = render(<Consumer label="design" path={path} />, { wrapper });
      await advanceTime(0);
      expect(screen.getByLabelText("design")).toHaveAttribute(
        "aria-busy",
        "true",
      );
      if (boundary === "last consumer leaves") view.unmount();
      else
        act(() => {
          rotateAuthGeneration();
          expect(read.mock.calls[0]?.[2].aborted).toBe(true);
          client.setQueryData(AUTH_SESSION_QUERY_KEY, null);
        });

      expect(read.mock.calls[0]?.[2].aborted).toBe(true);
      await advanceTime(10_000);
      expect(read).toHaveBeenCalledTimes(1);
      expect(createObjectUrl).not.toHaveBeenCalled();
    },
  );
});
