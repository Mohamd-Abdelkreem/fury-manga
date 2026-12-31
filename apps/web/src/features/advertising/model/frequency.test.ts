import { afterEach, expect, it, vi } from "vitest";
import { attempt, eligible } from "./frequency";

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});
it("shares the five-minute floor across formats and retains longer individual intervals", () => {
  const start = 1000000;
  const show = vi.fn(() => true);
  expect(attempt("push", 10, show, () => start)).toBe(true);
  expect(attempt("interstitial", 20, show, () => start + 299999)).toBe(false);
  expect(attempt("push", 10, show, () => start + 300000)).toBe(false);
  expect(attempt("interstitial", 20, show, () => start + 300000)).toBe(true);
  expect(attempt("push", 10, show, () => start + 600000)).toBe(true);
  expect(show).toHaveBeenCalledTimes(3);
});
it("allows an immediate retry after a blocked preview but suppresses duplicates after success", () => {
  expect(attempt("popunder", 30, () => false)).toBe(false);
  expect(attempt("popunder", 30, () => true)).toBe(true);
  expect(attempt("popunder", 30, () => true)).toBe(false);
});
it("suppresses corrupt or inaccessible state", () => {
  for (const push of [-1, Infinity, NaN, 1000001])
    expect(eligible({ push }, "push", 10, 1000000)).toBe(false);
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw new Error("storage blocked");
  });
  const show = vi.fn(() => true);
  expect(attempt("push", 10, show)).toBe(false);
  expect(show).not.toHaveBeenCalled();
});
