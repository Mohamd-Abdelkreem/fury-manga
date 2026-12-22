import {
  advertisingSettingsResponseSchema,
  type UpdateAdvertisingSettingsInput,
} from "@fury/contracts";
import { contractRequest } from "@/services/api/contract-request";

const url = "/admin/ads";

export const adminAdsApi = {
  read: (signal: AbortSignal) =>
    contractRequest(
      { method: "GET", url, signal },
      advertisingSettingsResponseSchema,
    ),
  update(input: UpdateAdvertisingSettingsInput) {
    return contractRequest(
      { method: "PATCH", url, data: input },
      advertisingSettingsResponseSchema,
    );
  },
};
