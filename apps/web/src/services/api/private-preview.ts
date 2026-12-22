import axios from "axios";

function waitForPreview(delay: number, signal?: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    signal?.throwIfAborted();
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", abort);
      resolve();
    }, delay);
    function abort() {
      clearTimeout(timer);
      reject(new DOMException("Preview cancelled", "AbortError"));
    }
    signal?.addEventListener("abort", abort, { once: true });
  });
}

// Keep the retry inside the current preview slot so it cannot fan out into new jobs.
export async function readPrivatePreview<T>(
  read: () => Promise<T>,
  signal?: AbortSignal,
): Promise<T> {
  try {
    return await read();
  } catch (error) {
    if (!axios.isAxiosError(error) || axios.isCancel(error)) throw error;
    const status = error.response?.status;
    const transient =
      status === undefined
        ? ["ERR_NETWORK", "ECONNABORTED", "ETIMEDOUT"].includes(
            error.code ?? "",
          )
        : [429, 502, 503, 504].includes(status);
    if (!transient) throw error;
    const seconds = Number(error.response?.headers["retry-after"]);
    if (seconds > 60) throw error;
    const delay = seconds > 0 ? seconds * 1000 : status === 429 ? 60_000 : 750;
    await waitForPreview(delay, signal);
    signal?.throwIfAborted();
    return read();
  }
}
