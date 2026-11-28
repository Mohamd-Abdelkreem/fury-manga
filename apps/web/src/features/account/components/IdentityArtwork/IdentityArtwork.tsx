"use client";

import Image from "next/image";
import { useEffect, useMemo, useState, type ReactNode } from "react";

import { useAccountAppearance } from "@/features/account/hooks/appearance.hooks";
import { useAppearanceInventory } from "@/features/account/hooks/use-appearance-inventory";
import {
  avatarRenditionPath,
  designRenditionPath,
} from "@/features/account/model/appearance-renditions";
import { useAppearanceResource } from "@/features/media/hooks/use-appearance-resource";
import { composeIdentity } from "@/features/media/model/compose-identity";

type IdentityProps = Readonly<{
  initials: string;
  fallback?: ReactNode;
  size: number;
  shape?: "circle" | "rounded";
}>;

type ArtworkProps = IdentityProps & {
  photo: string | null;
  frame: string | null;
  authenticated?: boolean;
};

export function IdentityArtwork(props: ArtworkProps) {
  if (!props.photo && !props.frame) return props.fallback ?? props.initials;
  return <ComposedIdentityArtwork {...props} />;
}

function ComposedIdentityArtwork({
  photo,
  frame,
  initials,
  fallback,
  size,
  shape = "circle",
  authenticated = true,
}: ArtworkProps) {
  const photoUrl = useAppearanceResource(photo, authenticated);
  const frameUrl = useAppearanceResource(frame, authenticated);
  const owner = useMemo(
    () => ({ photoUrl, frameUrl, initials, shape }),
    [photoUrl, frameUrl, initials, shape],
  );
  const [output, setOutput] = useState<{ owner: typeof owner; url: string }>();
  const [failed, setFailed] = useState<string>();

  useEffect(() => {
    if (!photoUrl && !frameUrl) return;
    const controller = new AbortController();
    let url: string | undefined;
    void composeIdentity(photoUrl, frameUrl, initials, shape, controller.signal)
      .then((blob) => {
        if (controller.signal.aborted || !blob) return;
        url = URL.createObjectURL(blob);
        setOutput({ owner, url });
      })
      .catch(() => {
        // Keep the identity placeholder visible when artwork cannot be decoded.
      });
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [owner, photoUrl, frameUrl, initials, shape]);

  if (output?.owner !== owner || failed === output.url)
    return fallback ?? initials;
  return (
    <Image
      src={output.url}
      width={size}
      height={size}
      alt=""
      unoptimized
      onError={() => {
        setFailed(output.url);
      }}
    />
  );
}

export function AccountIdentityArtwork(props: IdentityProps) {
  const { data } = useAccountAppearance();
  const frameId = data?.selections.avatarFrame.designId ?? null;
  const inventory = useAppearanceInventory(
    "avatar_frame",
    frameId,
    frameId !== null,
  );
  const frame = inventory.items.find(({ id }) => id === frameId);
  return (
    <IdentityArtwork
      {...props}
      photo={
        data?.avatarRendition
          ? avatarRenditionPath(
              data.avatar.version,
              props.size <= 48 ? "thumbnail" : "display",
            )
          : null
      }
      frame={
        frame?.thumbnail
          ? designRenditionPath(
              frame,
              props.size <= 48 ? "thumbnail" : "display",
            )
          : null
      }
    />
  );
}
