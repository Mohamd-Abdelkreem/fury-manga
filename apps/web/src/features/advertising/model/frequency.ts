import type { AdDecision } from "@fury/contracts";

export type Format = Exclude<keyof AdDecision, "banner">;
const formats = ["interstitial", "push", "popunder"] as const;
type History = Partial<Record<Format, number>>;
const key = "fury:local-ad:v1";
export function eligible(
  history: History,
  format: Format,
  interval: number,
  now: number,
) {
  return formats.every((other) => {
    const last = history[other];
    return (
      last === undefined ||
      (Number.isSafeInteger(last) &&
        last > 0 &&
        now - last >= Math.max(5, other === format ? interval : 0) * 60000)
    );
  });
}

export function attempt(
  format: Format,
  minutes: number,
  show: () => boolean,
  clock = Date.now,
) {
  try {
    const raw = localStorage.getItem(key);
    const history: unknown = raw === null ? {} : JSON.parse(raw);
    if (
      !history ||
      typeof history !== "object" ||
      Array.isArray(history) ||
      !eligible(history, format, minutes, clock())
    )
      return false;
    // Check writability before showing anything in restricted browser contexts.
    localStorage.setItem(key, JSON.stringify(history));
    if (!show()) return false;
    localStorage.setItem(
      key,
      JSON.stringify({ ...history, [format]: clock() }),
    );
    return true;
  } catch {
    return false;
  }
}
