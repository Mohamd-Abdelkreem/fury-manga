import type { GiftType } from "@fury/contracts";

export type NotificationSource = Readonly<
  | {
      type: "gift_grant";
      eventId: string;
      giftId: string;
      giftType: GiftType;
      giftName: string;
      giftMediaAssetId: string;
    }
  | { type: "chapter_publication"; eventId: string; chapterId: string }
>;

export type NotificationDisplay = Readonly<{ title: string; message: string }>;

export type NotificationDestination = Readonly<
  | { type: "gift_grant"; giftType: GiftType }
  | {
      type: "chapter_publication";
      chapter: { workSlug: string; segment: string } | null;
    }
>;
