"use client";

import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { CatalogWork } from "@fury/contracts";
import { MangaCard } from "@/components/ui/MangaCard/MangaCard";
import { useHomeHorizontalScroll } from "../hooks/use-home-horizontal-scroll";
import styles from "./HomeSections.module.css";

export function HomeCoverRow({
  works,
  children,
  emptyMessage,
  id,
}: Readonly<{
  works: readonly CatalogWork[];
  children: ReactNode;
  emptyMessage: string;
  id?: string;
}>) {
  const { scroller, reach, scroll } =
    useHomeHorizontalScroll<HTMLUListElement>(works);

  return (
    <>
      <div className={styles["header"]}>
        {children}
        {works.length !== 0 && (reach.previous || reach.next) ? (
          <div className={styles["rowControls"]}>
            <button
              type="button"
              aria-label="الأعمال السابقة"
              aria-disabled={!reach.previous}
              onClick={() => scroll(1)}
            >
              <ChevronRight size={18} aria-hidden />
            </button>
            <button
              type="button"
              aria-label="الأعمال التالية"
              aria-disabled={!reach.next}
              onClick={() => scroll(-1)}
            >
              <ChevronLeft size={18} aria-hidden />
            </button>
          </div>
        ) : null}
      </div>
      {works.length === 0 ? (
        <p className={styles["emptyMessage"]}>{emptyMessage}</p>
      ) : (
        <ul ref={scroller} className={styles["row"]} id={id}>
          {works.map((work) => (
            <li key={work.slug}>
              <MangaCard
                work={work}
                publishedChapters={[]}
                stretch
                prefetchWorkOnIntent
              />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
