import Image from "next/image";
import type {
  AppearanceRenditionPurpose,
  GiftDesignDto,
} from "@fury/contracts";
import { useGiftRendition } from "../../hooks/admin-gifts.hooks";

export function GiftArtwork({
  gift,
  purpose,
}: {
  gift: GiftDesignDto;
  purpose: AppearanceRenditionPurpose;
}) {
  const art = useGiftRendition(gift, purpose);
  if (art.url === undefined)
    return art.unavailable && purpose === "display" ? (
      <span role="status">تعذر عرض صورة الهدية.</span>
    ) : null;
  return (
    <Image
      src={art.url}
      alt={gift.name}
      fill
      sizes={gift.type === "avatar_frame" ? "100px" : "520px"}
      unoptimized
      style={{ objectFit: "contain", pointerEvents: "none" }}
    />
  );
}
