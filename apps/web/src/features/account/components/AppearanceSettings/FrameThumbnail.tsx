"use client";

import Image from "next/image";
import { useState } from "react";

import { designRenditionPath } from "@/features/account/model/appearance-renditions";
import { useAppearanceResource } from "@/features/media/hooks/use-appearance-resource";
import { useRenditionVisibility } from "@/features/media/hooks/use-rendition-visibility";

export function FrameThumbnail({
  frame,
  label,
  className,
  accent,
  load,
}: Readonly<{
  frame: { id: string; version: number; thumbnail: unknown };
  label: string;
  className: string | undefined;
  accent: string | null;
  load: boolean;
}>) {
  const { ref, visible } = useRenditionVisibility<HTMLSpanElement>();
  const url = useAppearanceResource(
    load && visible && frame.thumbnail
      ? designRenditionPath(frame, "thumbnail")
      : null,
  );
  const [failed, setFailed] = useState<string>();
  return (
    <span
      ref={ref}
      className={className}
      aria-hidden="true"
      style={{
        borderColor: accent ?? undefined,
        boxShadow: accent ? `0 0 0 3px ${accent}2a` : undefined,
      }}
    >
      {url && url !== failed ? (
        <Image
          src={url}
          alt=""
          width={36}
          height={36}
          unoptimized
          onError={() => {
            setFailed(url);
          }}
        />
      ) : (
        label
      )}
    </span>
  );
}
