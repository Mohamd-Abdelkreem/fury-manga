import Link from "next/link";
import { Clock, ChevronLeft } from "lucide-react";
import { MangaCard } from "@/components/ui/MangaCard/MangaCard";
import type { CatalogHomeData } from "@fury/contracts";
import styles from "../HomeSections.module.css";

export function LatestReleases({
  releases,
}: Readonly<{ releases: CatalogHomeData["latestReleases"] }>) {
  return (
    <section id="latest-releases" aria-labelledby="home-releases-title">
      <div className={styles["header"]}>
        <h2 id="home-releases-title" className={styles["heading"]}>
          <Clock size={16} aria-hidden />
          أحدث الإصدارات
        </h2>
        {releases.length > 0 ? (
          <Link
            href="/discover?sort=chapter-latest"
            className={styles["viewAll"]}
            prefetch={false}
          >
            عرض الأعمال حسب أحدث فصل
            <ChevronLeft size={14} aria-hidden />
          </Link>
        ) : null}
      </div>
      {releases.length === 0 ? (
        <p className={styles["emptyMessage"]}>
          لا توجد فصول منشورة متاحة حاليًا.
        </p>
      ) : (
        <ul className={styles["releaseGrid"]}>
          {releases.map(({ work, chapters }) => (
            <li key={work.slug}>
              <MangaCard
                work={work}
                publishedChapters={chapters}
                stretch
                prefetchWorkOnIntent
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
