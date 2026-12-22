import {
  bulkGiftGrantPreviewResponseSchema,
  bulkGiftGrantProgressResponseSchema,
  confirmBulkGiftGrantResponseSchema,
  reconcileBulkGiftGrantResponseSchema,
  giftDesignListResponseSchema,
  giftDesignResponseSchema,
  giftGrantHistoryResponseSchema,
  giftGrantResponseSchema,
  type AppearanceRenditionPurpose,
  type ConfirmBulkGiftGrantInput,
  type CreateGiftDesignCommand,
  type EditGiftDesignInput,
  type GiftDesignDto,
  type GiftDesignLifecycleInput,
  type GiftDesignListQuery,
  type GiftGrantHistoryQuery,
  type IssueGiftGrantInput,
  type RevokeGiftGrantInput,
} from "@fury/contracts";

import { readPrivatePreview } from "@/services/api/private-preview";
import { apiClient, getApiError } from "@/services/api/api-client";
import {
  contractRequest,
  ContractRequestError,
} from "@/services/api/contract-request";

const designs = "/admin/gifts/designs";
const grants = "/admin/gifts/grants";

export const adminGiftsApi = {
  list(params: GiftDesignListQuery, signal: AbortSignal) {
    return contractRequest(
      { method: "GET", url: designs, params, signal },
      giftDesignListResponseSchema,
    );
  },
  detail(id: string, signal?: AbortSignal) {
    return contractRequest(
      {
        method: "GET",
        url: `${designs}/${id}`,
        ...(signal === undefined ? {} : { signal }),
      },
      giftDesignResponseSchema,
    );
  },
  create(data: CreateGiftDesignCommand) {
    return contractRequest(
      { method: "POST", url: designs, data },
      giftDesignResponseSchema,
    );
  },
  edit(id: string, data: EditGiftDesignInput) {
    return contractRequest(
      { method: "PATCH", url: `${designs}/${id}`, data },
      giftDesignResponseSchema,
    );
  },
  lifecycle(id: string, data: GiftDesignLifecycleInput) {
    return contractRequest(
      { method: "PATCH", url: `${designs}/${id}/lifecycle`, data },
      giftDesignResponseSchema,
    );
  },
  history(params: GiftGrantHistoryQuery, signal?: AbortSignal) {
    return contractRequest(
      {
        method: "GET",
        url: grants,
        params,
        ...(signal === undefined ? {} : { signal }),
      },
      giftGrantHistoryResponseSchema,
    );
  },
  issue(data: IssueGiftGrantInput) {
    return contractRequest(
      { method: "POST", url: grants, data },
      giftGrantResponseSchema,
    );
  },
  revoke({ grantId, ...data }: RevokeGiftGrantInput) {
    return contractRequest(
      { method: "PATCH", url: `${grants}/${grantId}/revocation`, data },
      giftGrantResponseSchema,
    );
  },
  preview(giftId: string) {
    return contractRequest(
      { method: "POST", url: `${grants}/bulk/preview`, data: { giftId } },
      bulkGiftGrantPreviewResponseSchema,
    );
  },
  confirm(data: ConfirmBulkGiftGrantInput) {
    return contractRequest(
      { method: "POST", url: `${grants}/bulk/confirm`, data },
      confirmBulkGiftGrantResponseSchema,
    );
  },
  progress(id: string, signal?: AbortSignal) {
    return contractRequest(
      {
        method: "GET",
        url: `${grants}/bulk/${id}`,
        ...(signal === undefined ? {} : { signal }),
      },
      bulkGiftGrantProgressResponseSchema,
    );
  },
  resume(id: string) {
    return contractRequest(
      { method: "POST", url: `${grants}/bulk/${id}/resume`, data: {} },
      bulkGiftGrantProgressResponseSchema,
    );
  },
  reconcile(id: string) {
    return contractRequest(
      { method: "POST", url: `${grants}/bulk/${id}/closure`, data: {} },
      reconcileBulkGiftGrantResponseSchema,
    );
  },
  async rendition(
    gift: GiftDesignDto,
    purpose: AppearanceRenditionPurpose,
    signal: AbortSignal,
  ): Promise<Blob> {
    try {
      const density = window.devicePixelRatio >= 2 ? "2" : "1";
      const response = await readPrivatePreview(
        () =>
          apiClient.get<Blob>(`${designs}/${gift.id}/rendition`, {
            params: { purpose, density, version: gift.version },
            responseType: "blob",
            signal,
          }),
        signal,
      );
      if (
        !(response.data instanceof Blob) ||
        !["image/png", "image/webp"].includes(response.data.type) ||
        response.data.size === 0
      )
        throw new ContractRequestError("INVALID_RESPONSE", 0);
      return response.data;
    } catch (error) {
      if (error instanceof ContractRequestError) throw error;
      const safe = getApiError(error);
      throw new ContractRequestError(safe.code, safe.statusCode);
    }
  },
};
