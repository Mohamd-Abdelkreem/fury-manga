"use client";
import { BookOpen, Search } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type {
  CatalogCategoryListData,
  CatalogCategoryListQuery,
} from "@fury/contracts";
import { DiscoverHero } from "@/features/discover/components/DiscoverHero/DiscoverHero";
import { CatalogSearchButton } from "@/features/public-catalog/components/CatalogFilterBar/CatalogSearchButton";
import { usePublicCatalogCategories } from "@/features/public-catalog/hooks/public-catalog.hooks";
import { PublicCatalogState } from "@/features/public-catalog/components/PublicCatalogState";
import { CatalogPagination } from "@/features/public-catalog/components/CatalogPagination";
import { submitPublicListSearch } from "@/features/public-catalog/components/submit-public-list-search";
import { normalizeCategorySearch } from "@/features/public-catalog/model/catalog-query";
import { categoryHref } from "@/features/public-catalog/model/public-catalog.presentation";
import { usePublicRetryFocus } from "@/features/public-catalog/hooks/use-public-retry-focus";
import styles from "./CategoriesDirectory.module.css";

export function CategoriesDirectory({
  query: initialQuery,
  seed,
  initialUnavailable = false,
}: Readonly<{
  query: CatalogCategoryListQuery;
  seed?: CatalogCategoryListData;
  initialUnavailable?: boolean;
}>) {
  const params = useSearchParams();
  const { query } = normalizeCategorySearch(params.toString());
  const href = categoryHref(query.q, query.page);
  const result = usePublicCatalogCategories(
    query,
    seed === undefined ? {} : { seed: { query: initialQuery, data: seed } },
  );
  const data = result.data;
  const initialReadFailed =
    initialUnavailable &&
    href === categoryHref(initialQuery.q, initialQuery.page);
  const { target, requestFocus } = usePublicRetryFocus(href, result);
  return (
    <main
      data-public-catalog-focus=""
      ref={target}
      tabIndex={-1}
      className={styles["main"]}
      id="main-content"
      dir="rtl"
    >
      <DiscoverHero title="التصنيفات" />
      <form
        key={href}
        action="/categories"
        method="get"
        onSubmit={(event) => {
          submitPublicListSearch(event, normalizeCategorySearch);
        }}
        className={styles["searchForm"]}
      >
        <div className={styles["searchControl"]}>
          <Search className={styles["searchIcon"]} aria-hidden="true" />
          <label htmlFor="category-search">ابحث في أسماء التصنيفات</label>
          <input
            key={query.q ?? ""}
            id="category-search"
            type="search"
            enterKeyHint="search"
            name="q"
            maxLength={100}
            defaultValue={query.q ?? ""}
            placeholder="مثال: أكشن أو خيال"
          />
        </div>
        <CatalogSearchButton />
      </form>
      {result.isError || (data === undefined && initialReadFailed) ? (
        <PublicCatalogState
          kind="unavailable"
          retrying={result.isFetching}
          onRetry={() => {
            requestFocus();
            void result.refetch();
          }}
        />
      ) : data === undefined ? (
        <PublicCatalogState kind="loading" />
      ) : (
        <>
          {result.isFetching ? (
            <p role="status">جارٍ تحديث التصنيفات…</p>
          ) : null}
          {data.items.length === 0 ? (
            <PublicCatalogState
              kind={
                query.page > 1
                  ? "out-of-range"
                  : query.q
                    ? "filtered-empty"
                    : "empty"
              }
              resetHref={categoryHref(query.page > 1 ? query.q : undefined, 1)}
            />
          ) : (
            <section aria-label="قائمة التصنيفات" className={styles["grid"]}>
              {data.items.map((category) => (
                <Link
                  key={category.slug}
                  href={`/discover?category=${category.slug}`}
                  className={styles["card"]}
                >
                  <span className={styles["iconWrap"]}>
                    <BookOpen aria-hidden="true" />
                  </span>
                  <span>
                    <strong>{category.displayName}</strong>
                    <small>استكشف الأعمال المنشورة في هذا التصنيف</small>
                  </span>
                </Link>
              ))}
            </section>
          )}
          <CatalogPagination
            page={query.page}
            totalPages={data.pagination.totalPages}
            href={(page) => categoryHref(query.q, page)}
          />
        </>
      )}
    </main>
  );
}
