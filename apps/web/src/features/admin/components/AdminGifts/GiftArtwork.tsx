import Image from "next/image";
import { useRenditionVisibility } from "@/features/media/hooks/use-rendition-visibility";
import type {
  AppearanceRenditionPurpose,
  GiftDesignDto,
} from "@fury/contracts";
import { useGiftRendition } from "../../hooks/admin-gifts.hooks";

type ArtworkProps = {
  gift: GiftDesignDto;
  purpose: AppearanceRenditionPurpose;
};

export function GiftArtwork(props: ArtworkProps) {
  if (props.purpose === "display") return <GiftImage {...props} />;
  return <GiftThumbnail {...props} />;
}

function GiftThumbnail(props: ArtworkProps) {
  const { ref, visible } = useRenditionVisibility<HTMLSpanElement>();
  return (
    <span
      ref={ref}
      style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
    >
      {visible ? <GiftImage {...props} /> : null}
    </span>
  );
}

function GiftImage({ gift, purpose }: ArtworkProps) {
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
