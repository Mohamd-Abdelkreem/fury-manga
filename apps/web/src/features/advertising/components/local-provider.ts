import type { AdDecision } from "@fury/contracts";
import { attempt, type Format } from "../model/frequency";
import styles from "./local-provider.module.css";

function artwork(container: HTMLElement, label: string) {
  container.dir = "rtl";
  container.className = styles["card"] ?? "";
  container.dataset["adDemo"] = label;
  const note = document.createElement("span");
  note.textContent = "معاينة محلية · " + label;
  const title = document.createElement("strong");
  title.textContent = "✦ مهرجان القصص المصوّرة";
  const copy = document.createElement("p");
  copy.textContent = "اكتشف عوالم جديدة مع مختارات الأسبوع";
  container.append(note, title, copy);
}

export function openDemo() {
  let tab: Window | null = null;
  try {
    tab = window.open("about:blank", "_blank");
    if (!tab || tab.closed) return false;
    tab.opener = null;
    tab.document.title = "معاينة محلية · Popunder";
    const card = tab.document.createElement("main");
    artwork(card, "Popunder");
    card.style.cssText =
      "margin:12vh auto;max-width:30rem;background:linear-gradient(115deg,#171327,#7637aa);padding:2rem;color:white;border-radius:1rem;font:20px/2 sans-serif";
    tab.document.body.append(card);
    return true;
  } catch {
    tab?.close();
    return false;
  }
}

export function present(format: Exclude<Format, "popunder">) {
  const modal = format === "interstitial";
  const card = modal
    ? document.createElement("dialog")
    : document.createElement("aside");
  const previous = document.activeElement;
  artwork(card, modal ? "Interstitial" : "In-Page Push");
  card.setAttribute("aria-label", "معاينة إعلان محلي");
  const close = document.createElement("button");
  close.type = "button";
  close.textContent = modal ? "متابعة التصفح" : "إغلاق";
  let timer: number | undefined;
  function remove() {
    window.clearTimeout(timer);
    if (!card.isConnected) return;
    card.remove();
    if (modal && previous instanceof HTMLElement && previous.isConnected)
      previous.focus({ preventScroll: true });
  }
  close.onclick = remove;
  if (modal) card.append(close);
  else card.prepend(close);
  document.body.append(card);
  try {
    if (card instanceof HTMLDialogElement) {
      card.oncancel = remove;
      card.showModal();
      close.focus();
    } else timer = window.setTimeout(remove, 12000);
    return remove;
  } catch {
    remove();
    return undefined;
  }
}

export function startPreview(
  decision: Pick<AdDecision, "push" | "interstitial">,
) {
  let active = true;
  let cleanup: (() => void) | undefined;
  function run() {
    if (
      !active ||
      document.visibilityState !== "visible" ||
      document.querySelector('dialog[open],[role="dialog"],[data-ad-demo]')
    )
      return;
    for (const format of ["interstitial", "push"] as const) {
      const minutes = decision[format];
      if (
        minutes !== null &&
        attempt(format, minutes, () => {
          cleanup = present(format);
          return cleanup !== undefined;
        })
      )
        break;
    }
  }
  if ("locks" in navigator)
    void navigator.locks.request("fury-local-ad", run).catch(() => undefined);
  else run();
  return () => {
    active = false;
    cleanup?.();
  };
}
