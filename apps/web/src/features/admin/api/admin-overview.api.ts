import { adminOverviewResponseSchema } from "@fury/contracts";
import { contractRequest } from "@/services/api/contract-request";

export function readAdminOverview(signal: AbortSignal) {
  return contractRequest(
    { method: "GET", url: "/admin/overview", signal },
    adminOverviewResponseSchema,
  );
}
