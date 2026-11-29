"use client";

import Link from "next/link";
import { useState } from "react";
import { Sparkles, ChevronLeft } from "lucide-react";
import type { CatalogHomeData } from "@fury/contracts";
import { HomeCoverRow } from "../HomeCoverRow";
import styles from "../HomeSections.module.css";

export function SuggestionsSection({
  suggestions,
}: Readonly<{ suggestions: CatalogHomeData["suggestions"] }>) {
  const [selected, setSelected] = useState<string>();
  const tab =
    suggestions.find(({ category }) => category.slug === selected) ??
    suggestions[0];
  return (
    <section aria-labelledby="home-suggestions-title">
      <HomeCoverRow
        works={tab?.works ?? []}
        id="home-suggestion-works"
        emptyMessage="لا توجد أعمال مقترحة حاليًا."
      >
        <div className={styles["headingGroup"]}>
          <h2 id="home-suggestions-title" className={styles["heading"]}>
            <Sparkles size={16} aria-hidden />
            المقترحات
          </h2>
          {tab ? (
            <div
              className={styles["tabs"]}
              role="group"
              aria-label="تصنيفات المقترحات"
            >
              {suggestions.map(({ category }) => (
                <button
                  key={category.slug}
                  type="button"
                  onClick={() => setSelected(category.slug)}
                  aria-pressed={tab.category.slug === category.slug}
                  aria-controls="home-suggestion-works"
                >
                  {category.displayName}
                </button>
              ))}
            </div>
          ) : null}
        </div>
        {tab ? (
          <Link
            href={`/discover?category=${tab.category.slug}`}
            className={styles["viewAll"]}
            prefetch={false}
          >
            عرض كل أعمال التصنيف
            <ChevronLeft size={14} aria-hidden />
          </Link>
        ) : null}
      </HomeCoverRow>
    </section>
  );
}
