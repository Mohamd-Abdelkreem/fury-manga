import { createHash } from "node:crypto";

import type { CreateGiftDesignInput } from "@fury/contracts";

export const starterOwnerEmail = "mohamedabdelkreem770@gmail.com";

const collections = [
  {
    slug: "solar-drake",
    name: "تنين الشمس",
    description: "تنين من اللهب بدرجات النحاس والجمر",
    tone: "ember",
  },
  {
    slug: "raijin",
    name: "رايجين",
    description: "درع ساموراي أزرق يحيط به البرق",
    tone: "midnight",
  },
  {
    slug: "sakura",
    name: "ساكورا",
    description: "أزهار كرز وردية على أغصان مضفّرة",
    tone: "gold",
  },
  {
    slug: "oni",
    name: "الأوني البنفسجي",
    description: "قناع ذو قرنين تحيط به حبال مضفّرة",
    tone: "midnight",
  },
] as const;

type StarterArtwork = Readonly<
  Omit<CreateGiftDesignInput, "mediaAssetId"> & {
    key: string;
    filename: string;
  }
>;

export const starterArtwork: readonly StarterArtwork[] = collections.flatMap(
  ({ slug, name, description, tone }) => [
    {
      key: `avatar-${slug}`,
      filename: `avatar-${slug}.png`,
      name,
      description,
      tone: null,
      type: "avatar_frame",
      status: "active",
    },
    {
      key: `comment-${slug}`,
      filename: `comment-${slug}.png`,
      name,
      description,
      tone,
      type: "comment_decoration",
      status: "active",
    },
  ],
);

export const starterCommandId = (key: string) => {
  const digest = createHash("sha256")
    .update(`fury:starter-artwork:1:${key}`)
    .digest("hex")
    .slice(0, 32);
  return `${digest.slice(0, 8)}-${digest.slice(8, 12)}-8${digest.slice(13, 16)}-8${digest.slice(17, 20)}-${digest.slice(20)}`;
};
