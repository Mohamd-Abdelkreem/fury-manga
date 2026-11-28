import {
  accountAppearanceResponseSchema,
  accountAvatarResponseSchema,
  appearanceSelectionResponseSchema,
  ownedAppearanceResponseSchema,
  type GiftType,
  type SetAccountAvatarInput,
} from "@fury/contracts";

import { contractRequest } from "@/services/api/contract-request";

const root = "/users/me";
export const appearanceApi = {
  read: (signal: AbortSignal) =>
    contractRequest(
      { method: "GET", url: `${root}/appearance`, signal },
      accountAppearanceResponseSchema,
    ),
  owned: (kind: GiftType, page: number, signal: AbortSignal) =>
    contractRequest(
      {
        method: "GET",
        url: `${root}/appearance/inventory`,
        params: { kind, page },
        signal,
      },
      ownedAppearanceResponseSchema,
    ),
  setAvatar: (input: SetAccountAvatarInput, signal: AbortSignal) =>
    contractRequest(
      { method: "PUT", url: `${root}/avatar`, data: input, signal },
      accountAvatarResponseSchema,
    ),
  setSelection: (
    kind: GiftType,
    input: { designId: string | null; expectedVersion: number },
    signal: AbortSignal,
  ) =>
    contractRequest(
      { method: "PUT", url: `${root}/appearance/${kind}`, data: input, signal },
      appearanceSelectionResponseSchema,
    ),
};
