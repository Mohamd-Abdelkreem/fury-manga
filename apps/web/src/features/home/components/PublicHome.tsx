"use client";

import { LocalAds } from "@/features/advertising/components/LocalAds";
import type { AdDecision } from "@fury/contracts";
import { useCallback, useEffect, useState } from "react";
import { PublicCardArtworkGate } from "@/features/public-catalog/components/PublicCardArtworkGate";
import { AdvertisementSlot } from "@/features/advertising/components/AdvertisementSlot/AdvertisementSlot";
import type { CatalogHomeData } from "@fury/contracts";
import { TrendingUp } from "lucide-react";
import { Navbar } from "./Navbar/Navbar";
import { HeroSection } from "./HeroSection/HeroSection";
import { CategoryShortcuts } from "./CategoryShortcuts";
import { HomeCoverRow } from "./HomeCoverRow";
import { DiscordBanner } from "./DiscordBanner/DiscordBanner";
import { LatestReleases } from "./LatestReleases/LatestReleases";
import { SuggestionsSection } from "./SuggestionsSection/SuggestionsSection";
import { Footer } from "./Footer/Footer";
import { PublicCatalogState } from "@/features/public-catalog/components/PublicCatalogState";
import { usePublicCatalogHome } from "@/features/public-catalog/hooks/public-catalog.hooks";
import { usePublicRetryFocus } from "@/features/public-catalog/hooks/use-public-retry-focus";
import styles from "@/app/page.module.css";
import sections from "./HomeSections.module.css";

export function PublicHome({
  ads,
  seed,
  initialUnavailable = false,
  communityUrl,
}: Readonly<{
  ads?: AdDecision | null;
  seed?: CatalogHomeData;
  initialUnavailable?: boolean;
  communityUrl?: string | undefined;
}>) {
  const home = usePublicCatalogHome(seed === undefined ? {} : { seed });
  const data = home.isError ? undefined : home.data;
  const [cardsReady, setCardsReady] = useState(false);
  const hasHero = (data?.featured.length ?? 0) > 0;
  useEffect(() => {
    if (!hasHero || cardsReady) return;
    const deadline = window.setTimeout(() => {
      setCardsReady(true);
    }, 1200);
    return () => {
      window.clearTimeout(deadline);
    };
  }, [hasHero, cardsReady]);
  const releaseCards = useCallback((ready: boolean) => {
    if (ready) setCardsReady(true);
  }, []);
  const { target, requestFocus } = usePublicRetryFocus("home", home);
  return (
    <div className={styles["pageWrapper"]} dir="rtl">
      <Navbar />
      <main data-public-catalog-focus="" ref={target} tabIndex={-1}>
        {data === undefined ? (
          <div className={styles["contentContainer"]}>
            {home.isError || initialUnavailable ? (
              <PublicCatalogState
                kind="unavailable"
                retrying={home.isFetching}
                onRetry={() => {
                  requestFocus();
                  void home.refetch();
                }}
              />
            ) : (
              <PublicCatalogState kind="loading" />
            )}
            <DiscordBanner communityUrl={communityUrl} />
          </div>
        ) : (
          <>
            <HeroSection
              featured={data.featured}
              nextAfter={data.featuredNextAfter}
              homeSnapshot={data}
              onArtworkReady={releaseCards}
            />
            <PublicCardArtworkGate.Provider value={!hasHero || cardsReady}>
              <CategoryShortcuts categories={data.categoryShortcuts} />
              <div className={styles["contentContainer"]}>
                <section id="trending" aria-labelledby="home-trending-title">
                  <HomeCoverRow
                    works={data.trending}
                    emptyMessage="لا توجد أعمال رائجة خلال آخر سبعة أيام."
                  >
                    <h2
                      id="home-trending-title"
                      className={sections["heading"]}
                    >
                      <TrendingUp size={16} aria-hidden />
                      الأعمال الرائجة
                    </h2>
                  </HomeCoverRow>
                </section>
                <DiscordBanner communityUrl={communityUrl} />
                {ads ? <LocalAds decision={ads} /> : null}
                {ads?.banner ? (
                  <AdvertisementSlot placement="home-banner" preview />
                ) : null}
                <LatestReleases releases={data.latestReleases} />
                <SuggestionsSection suggestions={data.suggestions} />
              </div>
            </PublicCardArtworkGate.Provider>
          </>
        )}
      </main>
      <Footer
        categories={data?.categoryShortcuts ?? []}
        trendingAvailable={data !== undefined}
      />
    </div>
  );
}
