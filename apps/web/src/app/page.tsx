import { EarlyPublicArtwork } from "@/features/public-catalog/components/EarlyPublicArtwork";
import { readHomeAdPreview } from "@/features/advertising/api/home-advertising.server";
import { PublicHome } from "@/features/home/components/PublicHome";
import { publicCatalogServer } from "@/features/public-catalog/api/public-catalog.server";
import { SafePublicCatalogError } from "@/features/public-catalog/model/public-catalog.errors";
import { getServerEnvironment } from "@/config/server-environment";
import { publicPageMetadata } from "@/features/public-catalog/api/public-catalog.seo";

export const generateMetadata = () =>
  publicPageMetadata(
    "/",
    "Fury — اكتشف الأعمال المنشورة",
    "اكتشف الأعمال المميزة وأحدث الفصول والتصنيفات المنشورة على Fury.",
  );
export const dynamic = "force-dynamic";
export default async function HomePage() {
  const { COMMUNITY_URL: communityUrl } = getServerEnvironment();
  const catalogHome = publicCatalogServer.getHome().catch((error: unknown) => {
    if (!(error instanceof SafePublicCatalogError)) throw error;
    return undefined;
  });
  const [seed, showHomeAdPreview] = await Promise.all([
    catalogHome,
    readHomeAdPreview(),
  ]);
  const hero = seed?.featured[0];
  return (
    <>
      {hero === undefined ? null : (
        <EarlyPublicArtwork
          slug={hero.slug}
          kind={hero.backgroundPath === null ? "cover" : "background"}
        />
      )}
      <PublicHome
        {...(seed === undefined ? { initialUnavailable: true } : { seed })}
        communityUrl={communityUrl}
        showHomeAdPreview={showHomeAdPreview}
      />
    </>
  );
}
