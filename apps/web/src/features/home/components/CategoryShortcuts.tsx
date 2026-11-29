"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { CatalogCategory } from "@fury/contracts";
import { useHomeHorizontalScroll } from "../hooks/use-home-horizontal-scroll";
import styles from "./HomeSections.module.css";

export function CategoryShortcuts({
  categories,
}: Readonly<{ categories: readonly CatalogCategory[] }>) {
  const { scroller, reach, scroll } = useHomeHorizontalScroll<HTMLDivElement>(
    categories,
    240,
  );
  if (categories.length === 0) return null;
  const fits = !reach.previous && !reach.next;
  return (
    <nav className={styles["shortcuts"]} aria-label="تصنيفات الأعمال">
      <button
        type="button"
        aria-label="التصنيفات السابقة"
        aria-disabled={!reach.previous}
        data-no-overflow={fits || undefined}
        onClick={() => scroll(1)}
      >
        <ChevronRight size={16} aria-hidden />
      </button>
      <div className={styles["shortcutLinks"]} ref={scroller}>
        {categories.map(({ slug, displayName }) => (
          <Link key={slug} href={`/discover?category=${slug}`} prefetch={false}>
            {displayName}
          </Link>
        ))}
      </div>
      <button
        type="button"
        aria-label="التصنيفات التالية"
        aria-disabled={!reach.next}
        data-no-overflow={fits || undefined}
        onClick={() => scroll(-1)}
      >
        <ChevronLeft size={16} aria-hidden />
      </button>
    </nav>
  );
}
