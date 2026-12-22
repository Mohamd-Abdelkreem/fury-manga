import axios from "axios";

function waitForImageRetry(delay: number, signal?: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    signal?.throwIfAborted();
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", abort);
      resolve();
    }, delay);
    function abort() {
      clearTimeout(timer);
      reject(new DOMException("Image read cancelled", "AbortError"));
    }
    signal?.addEventListener("abort", abort, { once: true });
  });
}

// Keep the retry inside the current image slot so it cannot fan out into new jobs.
export async function readImage<T>(
  read: () => Promise<T>,
  signal: AbortSignal | undefined,
  purpose: "preview" | "reader" | "catalog" | "appearance",
): Promise<T> {
  try {
    return await read();
  } catch (error) {
    if (!axios.isAxiosError(error) || axios.isCancel(error)) throw error;
    const status = error.response?.status;
    // Appearance processing already backs off on MEDIA_PROCESSING_BUSY.
    if (status === 503 && purpose === "appearance") throw error;
    const transient =
      status === undefined
        ? ["ERR_NETWORK", "ECONNABORTED", "ETIMEDOUT"].includes(
            error.code ?? "",
          )
        : [429, 502, 503, 504].includes(status);
    if (!transient) throw error;
    const seconds = Number(error.response?.headers["retry-after"]);
    if (
      seconds > 60 ||
      (status === 429 && !(seconds > 0) && purpose !== "preview")
    )
      throw error;
    const delay = seconds > 0 ? seconds * 1000 : status === 429 ? 60_000 : 500;
    await waitForImageRetry(delay, signal);
    signal?.throwIfAborted();
    return read();
  }
}
