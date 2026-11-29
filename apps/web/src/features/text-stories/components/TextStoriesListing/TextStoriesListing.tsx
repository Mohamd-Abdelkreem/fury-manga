import type {
  CatalogCategoryListData,
  CatalogWorkListQuery,
} from "@fury/contracts";
import type { ReactNode } from "react";

import { DiscoverHero } from "@/features/discover/components/DiscoverHero/DiscoverHero";
import { CatalogFilterBar } from "@/features/public-catalog/components/CatalogFilterBar/CatalogFilterBar";
import type { CatalogFilterOption } from "@/features/public-catalog/components/CatalogFilterBar/CatalogFilterSelect";
import { workTypeLabels } from "@/features/public-catalog/model/public-catalog.presentation";

import styles from "./TextStoriesListing.module.css";

const STORY_TYPE_OPTIONS: readonly CatalogFilterOption[] = [
  { value: "", label: "الجميع" },
  { value: "novel", label: workTypeLabels.novel },
  { value: "text-story", label: workTypeLabels["text-story"] },
];

export function TextStoriesListing({
  query,
  categories,
  children,
}: Readonly<{
  query: CatalogWorkListQuery;
  categories?: CatalogCategoryListData | undefined;
  children: ReactNode;
}>) {
  return (
    <main className={styles["main"]} id="main-content">
      <DiscoverHero title="الروايات والقصص النصية" />

      <CatalogFilterBar
        action="/stories"
        idPrefix="stories"
        query={query}
        categories={categories}
        typeOptions={STORY_TYPE_OPTIONS}
      />

      {children}
    </main>
  );
}
