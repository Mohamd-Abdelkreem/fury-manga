import type {
  CatalogFeaturedPageData,
  CatalogFeaturedWork,
} from "@fury/contracts";

export const featuredWorksInOrder = (
  initial: readonly CatalogFeaturedWork[],
  pages: readonly CatalogFeaturedPageData[] = [],
): CatalogFeaturedWork[] => {
  const seen = new Set(initial.map(({ slug }) => slug));
  const ordered = [...initial];
  for (const { items } of pages) {
    for (const work of items) {
      if (seen.has(work.slug)) continue;
      seen.add(work.slug);
      ordered.push(work);
    }
  }
  return ordered;
};
