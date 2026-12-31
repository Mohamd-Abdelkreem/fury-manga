import { advertisingPreviewResponseSchema } from "@fury/contracts";
import { getServerEnvironment } from "@/config/server-environment";

export async function readPreview(
  surface: "home" | "manga" | "stories" | "work",
) {
  if (process.env.NODE_ENV !== "development") return null;
  try {
    const { SERVER_API_URL } = getServerEnvironment();
    const response = await fetch(`${SERVER_API_URL}/advertising/preview`, {
      cache: "no-store",
      credentials: "omit",
      redirect: "error",
      signal: AbortSignal.timeout(300),
    });
    if (!response.ok) return null;
    const result = advertisingPreviewResponseSchema.parse(
      await response.json(),
    ).data;
    return result?.[surface] ?? null;
  } catch {
    return null;
  }
}
