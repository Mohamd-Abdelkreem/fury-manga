import { homeAdvertisingResponseSchema } from "@fury/contracts";
import { getServerEnvironment } from "@/config/server-environment";

export async function readHomeAdPreview(): Promise<boolean> {
  if (process.env.NODE_ENV !== "development") return false;
  const { SERVER_API_URL } = getServerEnvironment();
  try {
    const response = await fetch(`${SERVER_API_URL}/advertising/home`, {
      cache: "no-store",
      credentials: "omit",
      redirect: "error",
      signal: AbortSignal.timeout(1000),
    });
    if (!response.ok) return false;
    const decision = homeAdvertisingResponseSchema.safeParse(
      await response.json(),
    );
    return decision.success && decision.data.data.mode === "local-preview";
  } catch {
    // A failed preview read must not prevent the catalog from rendering.
    return false;
  }
}
