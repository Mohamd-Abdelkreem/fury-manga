import Link from "next/link";
import type { Route } from "next";
import styles from "@/features/text-stories/components/TextStoriesListing/TextStoriesListing.module.css";

type PageControlProps = Readonly<{
  className: string | undefined;
  page: number;
  href: ((page: number) => string) | undefined;
  onPageChange: ((page: number) => void) | undefined;
  label: string;
}>;

/**
 * A page control is a link when the page is a destination and a button when the
 * selection is local, so both keep the same visual and semantic family.
 */
function PageControl({
  className,
  page,
  href,
  onPageChange,
  label,
}: PageControlProps) {
  if (href !== undefined) {
    return (
      <Link className={className} href={href(page) as Route}>
        {label}
      </Link>
    );
  }
  if (onPageChange === undefined) return null;
  return (
    <button
      type="button"
      className={className}
      onClick={() => {
        onPageChange(page);
      }}
    >
      {label}
    </button>
  );
}

export function CatalogPagination({
  page,
  totalPages,
  href,
  onPageChange,
  label = "صفحات النتائج",
}: Readonly<{
  page: number;
  totalPages: number;
  href?: (page: number) => string;
  onPageChange?: (page: number) => void;
  label?: string;
}>) {
  if (totalPages < 2 || page > totalPages) return null;
  const previous = page > 1 ? page - 1 : null;
  const next = page < totalPages ? page + 1 : null;
  return (
    <nav className={styles["paginationWrapper"]} aria-label={label}>
      {previous === null ? null : (
        <PageControl
          className={styles["pageBtn"]}
          page={previous}
          href={href}
          onPageChange={onPageChange}
          label="السابق"
        />
      )}
      <span role="status">
        الصفحة {page} من {totalPages}
      </span>
      {next === null ? null : (
        <PageControl
          className={styles["pageBtn"]}
          page={next}
          href={href}
          onPageChange={onPageChange}
          label="التالي"
        />
      )}
    </nav>
  );
}
