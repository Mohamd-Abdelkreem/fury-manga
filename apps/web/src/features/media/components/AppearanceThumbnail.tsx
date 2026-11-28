"use client";

import Image from "next/image";
import { useState } from "react";

import { useAppearanceResource } from "../hooks/use-appearance-resource";
import { useRenditionVisibility } from "../hooks/use-rendition-visibility";

export function AppearanceThumbnail({
  path,
  size,
  enabled = true,
}: Readonly<{ path: string; size: number; enabled?: boolean }>) {
  const { ref, visible } = useRenditionVisibility<HTMLSpanElement>();
  const url = useAppearanceResource(enabled && visible ? path : null);
  const [failed, setFailed] = useState<string>();
  return (
    <span
      aria-hidden="true"
      ref={ref}
      style={{ float: "inline-end", width: size, height: size }}
      data-appearance-thumbnail
    >
      {url && url !== failed ? (
        <Image
          src={url}
          alt=""
          width={size}
          height={size}
          style={{ objectFit: "contain" }}
          unoptimized
          onError={() => {
            setFailed(url);
          }}
        />
      ) : null}
    </span>
  );
}
