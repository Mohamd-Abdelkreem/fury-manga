import type {
  CatalogCategoryListData,
  CatalogWorkListQuery,
} from "@fury/contracts";

import { CatalogFilterBar } from "@/features/public-catalog/components/CatalogFilterBar/CatalogFilterBar";
import type { CatalogFilterOption } from "@/features/public-catalog/components/CatalogFilterBar/CatalogFilterSelect";
import { workTypeLabels } from "@/features/public-catalog/model/public-catalog.presentation";

const DISCOVER_TYPE_OPTIONS: readonly CatalogFilterOption[] = [
  { value: "", label: "الجميع" },
  ...Object.entries(workTypeLabels).map(([value, label]) => ({
    value,
    label,
  })),
];

export function DiscoverFilters({
  query,
  categories,
}: Readonly<{
  query: CatalogWorkListQuery;
  categories?: CatalogCategoryListData | undefined;
}>) {
  return (
    <CatalogFilterBar
      action="/discover"
      idPrefix="discover"
      query={query}
      categories={categories}
      typeOptions={DISCOVER_TYPE_OPTIONS}
    />
  );
}
