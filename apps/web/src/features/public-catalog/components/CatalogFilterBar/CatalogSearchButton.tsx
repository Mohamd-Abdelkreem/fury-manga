import { Search } from "lucide-react";

import { cn } from "@/lib/utils";

import styles from "./CatalogFilterBar.module.css";

type CatalogSearchButtonProps = Readonly<{
  label?: string;
  className?: string;
  type?: "submit" | "button";
}>;

/** Shared primary search action button matching the catalog filter bar styling. */
export function CatalogSearchButton({
  label = "البحث",
  className,
  type = "submit",
}: CatalogSearchButtonProps) {
  return (
    <button type={type} className={cn(styles["searchBtn"], className)}>
      <Search aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
}
