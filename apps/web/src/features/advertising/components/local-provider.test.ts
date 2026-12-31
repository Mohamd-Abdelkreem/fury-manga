import { afterEach, expect, it, vi } from "vitest";
import { present, startPreview } from "./local-provider";

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal");
  localStorage.clear();
  document.body.replaceChildren();
});
it("cleans up the floating card and timer on navigation", () => {
  vi.useFakeTimers();
  const close = startPreview({
    push: 10,

    interstitial: null,
  });
  expect(document.querySelectorAll("[data-ad-demo]")).toHaveLength(1);
  const timers = vi.getTimerCount();
  close();
  expect(document.querySelector("[data-ad-demo]")).toBeNull();
  expect(vi.getTimerCount()).toBe(timers - 1);
});
it("restores the initiating control on cancel", () => {
  const button = document.createElement("button");
  document.body.append(button);
  button.focus();
  // jsdom provides the dialog element without its native modal method.
  Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.setAttribute("open", "");
    },
  });
  const cleanup = present("interstitial");
  const dialog = document.querySelector("dialog");
  expect(dialog).not.toBeNull();
  expect(document.activeElement).toBe(dialog?.querySelector("button"));
  dialog?.dispatchEvent(new Event("cancel"));
  expect(document.activeElement).toBe(button);
  cleanup?.();
});
