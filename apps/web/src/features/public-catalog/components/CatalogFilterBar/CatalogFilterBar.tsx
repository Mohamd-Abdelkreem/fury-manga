import type {
  CatalogCategoryListData,
  CatalogWorkListQuery,
} from "@fury/contracts";

import { CatalogCategorySelect } from "../CatalogCategorySelect";
import { submitPublicListSearch } from "../submit-public-list-search";
import {
  normalizeCatalogSearch,
  publicQueryParameters,
} from "../../model/catalog-query";
import { storyStatusLabels } from "../../model/public-catalog.presentation";

import styles from "./CatalogFilterBar.module.css";
import {
  CatalogFilterSelect,
  type CatalogFilterOption,
} from "./CatalogFilterSelect";
import { CatalogSearchButton } from "./CatalogSearchButton";

const STATUS_OPTIONS: readonly CatalogFilterOption[] = [
  { value: "", label: "الجميع" },
  ...Object.entries(storyStatusLabels).map(([value, label]) => ({
    value,
    label,
  })),
];

const SORT_OPTIONS: readonly CatalogFilterOption[] = [
  { value: "newest", label: "الافتراضي" },
  { value: "title-asc", label: "أ - ي" },
  { value: "title-desc", label: "ي - أ" },
  { value: "chapter-latest", label: "تحديث" },
];

type CatalogFilterBarProps = Readonly<{
  action: "/discover" | "/stories";
  idPrefix: string;
  query: CatalogWorkListQuery;
  categories?: CatalogCategoryListData | undefined;
  typeOptions: readonly CatalogFilterOption[];
}>;

/** Shared GET-form filter bar used by both `/discover` and `/stories` catalog listings. */
export function CatalogFilterBar({
  action,
  idPrefix,
  query,
  categories,
  typeOptions,
}: CatalogFilterBarProps) {
  return (
    <form
      key={publicQueryParameters(query).toString()}
      action={action}
      method="get"
      onSubmit={(event) => {
        submitPublicListSearch(event, (search) =>
          normalizeCatalogSearch(search, query.view),
        );
      }}
      className={styles["filterForm"]}
      dir="rtl"
    >
      {query.q !== undefined ? (
        <input type="hidden" name="q" value={query.q} />
      ) : null}
      <CatalogFilterSelect id={`${idPrefix}-category`} label="التصنيفات">
        <CatalogCategorySelect
          key={query.category ?? ""}
          id={`${idPrefix}-category`}
          value={query.category ?? ""}
          seed={categories}
        />
      </CatalogFilterSelect>
      <CatalogFilterSelect
        id={`${idPrefix}-status`}
        label="الحالة"
        name="status"
        defaultValue={query.status ?? ""}
        options={STATUS_OPTIONS}
      />
      <CatalogFilterSelect
        id={`${idPrefix}-type`}
        label="النوع"
        name="type"
        defaultValue={query.type ?? ""}
        options={typeOptions}
      />
      <CatalogFilterSelect
        id={`${idPrefix}-sort`}
        label="بحسب"
        name="sort"
        defaultValue={query.sort}
        options={SORT_OPTIONS}
      />
      <CatalogSearchButton />
    </form>
  );
}
