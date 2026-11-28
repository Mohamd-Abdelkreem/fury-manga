import type { GiftDesignDto } from "@fury/contracts";

export const markerColor = (gift: GiftDesignDto) =>
  gift.accentColor ?? "#ff4747";
