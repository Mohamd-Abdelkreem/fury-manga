"use client";

import React from "react";
import Link from "next/link";
import { Star } from "lucide-react";
import type { CatalogChapter } from "@fury/contracts";
import { readerChapterPath } from "@/features/reader/model/reader.keys";
import { cn } from "@/lib/utils";
import styles from "./MangaCard.module.css";

export type WorkLinkPrefetch = Pick<
  React.ComponentProps<typeof Link>,
  "prefetch" | "onMouseEnter" | "onFocus"
>;

interface CardMetaProps {
  id: number | string;
  title: string;
  chapter: string;
  rating?: number | undefined;
  publicCatalog?: boolean;
  isSmall: boolean;
  publishedChapters?: readonly CatalogChapter[];
  workLink?: WorkLinkPrefetch;
}

export function CardMeta({
  id,
  title,
  chapter,
  rating,
  isSmall,
  publicCatalog = false,
  publishedChapters,
  workLink,
}: CardMetaProps) {
  const displayRating =
    rating === undefined
      ? undefined
      : rating > 5
        ? (rating / 2).toFixed(1)
        : rating.toFixed(1);

  const numMatch = chapter.match(/\d+/);
  const latestNum = numMatch ? parseInt(numMatch[0], 10) : null;

  const chapters =
    !publicCatalog && latestNum
      ? [latestNum, latestNum - 1].filter((n) => n > 0).slice(0, 2)
      : [];

  return (
    <div className={styles["meta"]}>
      <Link
        href={`/story/${id}`}
        className={styles["metaTitleLink"]}
        {...workLink}
      >
        <h3
          dir="auto"
          className={cn(
            styles["metaTitle"],
            publishedChapters !== undefined && styles["wrappingTitle"],
          )}
          style={{
            fontSize: isSmall ? "0.92rem" : "1.02rem",
          }}
          title={title}
        >
          {title}
        </h3>
      </Link>

      {publishedChapters === undefined || publishedChapters.length > 0 ? (
        <div className={styles["metaInfoRow"]}>
          <div className={styles["chapterList"]}>
            {publishedChapters !== undefined ? (
              publishedChapters.map(({ number, title: chapterTitle }) => (
                <Link
                  key={number}
                  href={readerChapterPath(String(id), number)}
                  className={styles["metaChapter"]}
                  prefetch={false}
                  aria-label={`فصل ${String(number)} — ${chapterTitle}`}
                >
                  فصل {number}
                </Link>
              ))
            ) : chapters.length > 0 ? (
              chapters.map((chNum) => (
                <Link
                  key={chNum}
                  href={`/story/${id}/chapter/${chNum}`}
                  className={styles["metaChapter"]}
                >
                  {`فصل ${chNum}`}
                </Link>
              ))
            ) : (
              <span className={styles["metaChapter"]}>{chapter}</span>
            )}
          </div>

          {displayRating !== undefined ? (
            <div className={styles["metaRating"]}>
              <Star
                className={styles["starIcon"]}
                style={{
                  width: isSmall ? 12 : 14,
                  height: isSmall ? 12 : 14,
                  fill: "var(--accent)",
                  color: "var(--accent)",
                }}
              />
              <span className={styles["ratingValue"]}>{displayRating}</span>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
