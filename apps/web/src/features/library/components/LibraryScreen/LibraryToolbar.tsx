import {
  BookOpenText,
  ImageIcon,
  LayoutGrid,
  List,
  SlidersHorizontal,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { Button } from "@/components/ui/Button/Button";
import { SearchBar } from "@/components/ui/SearchBar/SearchBar";
import { SelectMenu } from "@/components/ui/SelectMenu/SelectMenu";
import type {
  ContentTypeFilter,
  SortOption,
  StatusFilter,
  ViewMode,
} from "./library.types";
import { LIBRARY_SEARCH_MAX_LENGTH } from "@fury/contracts";

import { libraryCopy } from "../../model/library.presentation";
import styles from "./LibraryScreen.module.css";

type FilterOption = Readonly<{
  value: ContentTypeFilter;
  label: string;
  icon?: LucideIcon;
}>;

const CONTENT_TYPE_OPTIONS: readonly FilterOption[] = [
  { value: "all", label: "الكل" },
  { value: "illustrated", label: "مصوّر", icon: ImageIcon },
  { value: "text", label: "نصي", icon: BookOpenText },
] as const;

type LibraryToolbarProps = Readonly<{
  contentType: ContentTypeFilter;
  statusFilter: StatusFilter;
  sortOption: SortOption;
  viewMode: ViewMode;
  query: string;
  /** The number of saved Works that match the current selection. */
  matchingCount: number;
  refreshState?: "idle" | "refreshing" | "failed";
  /** The deliberate retry of a failed background refresh. */
  onRetryRefresh?: () => void;
  onContentTypeChange: (filter: ContentTypeFilter) => void;
  onStatusFilterChange: (status: StatusFilter) => void;
  onSortChange: (sort: SortOption) => void;
  onViewModeChange: (mode: ViewMode) => void;
  onQueryChange: (query: string) => void;
  onResetFilters: () => void;
}>;

export function LibraryToolbar({
  contentType,
  statusFilter,
  sortOption,
  viewMode,
  query,
  matchingCount,
  refreshState = "idle",
  onRetryRefresh,
  onContentTypeChange,
  onStatusFilterChange,
  onSortChange,
  onViewModeChange,
  onQueryChange,
  onResetFilters,
}: LibraryToolbarProps) {
  const hasActiveFilters =
    query.trim().length > 0 ||
    contentType !== "all" ||
    statusFilter !== "all" ||
    sortOption !== "default";

  return (
    <section
      className={styles["toolbar"]}
      aria-labelledby="library-content-title"
    >
      <div className={styles["toolbarHeading"]}>
        <div>
          <span className={styles["sectionMark"]} aria-hidden="true" />
          <h2 id="library-content-title">محتوى مكتبتك</h2>
        </div>
        <div className={styles["toolbarMeta"]}>
          <p role="status">{matchingCount} أعمال ظاهرة</p>
          {refreshState === "refreshing" ? (
            <p role="status">{libraryCopy.refreshing.message}</p>
          ) : null}
          {refreshState === "failed" ? (
            <>
              <p role="status">{libraryCopy.backgroundFailure.message}</p>
              <Button variant="subtle" size="xs" onClick={onRetryRefresh}>
                {libraryCopy.error.retry}
              </Button>
            </>
          ) : null}
          {hasActiveFilters && (
            <Button variant="subtle" size="xs" onClick={onResetFilters}>
              <X aria-hidden="true" />
              إعادة تعيين الفلاتر
            </Button>
          )}
        </div>
      </div>

      <div className={styles["toolbarControls"]}>
        <SearchBar
          type="search"
          label="ابحث داخل المكتبة"
          value={query}
          maxLength={LIBRARY_SEARCH_MAX_LENGTH}
          onChange={(event) => {
            onQueryChange(event.target.value);
          }}
          onClear={() => {
            onQueryChange("");
          }}
          clearAriaLabel="مسح حقل البحث"
          placeholder="اكتب عنوان العمل"
          containerClassName={styles["searchField"]}
        />

        <div
          className={styles["filters"]}
          role="group"
          aria-label="نوع المحتوى"
        >
          {CONTENT_TYPE_OPTIONS.map((option) => {
            const Icon = option.icon;
            return (
              <Button
                key={option.value}
                variant={contentType === option.value ? "subtle" : "secondary"}
                size="md"
                active={contentType === option.value}
                aria-pressed={contentType === option.value}
                onClick={() => {
                  onContentTypeChange(option.value);
                }}
              >
                {Icon === undefined ? null : <Icon aria-hidden="true" />}
                {option.label}
              </Button>
            );
          })}
        </div>
      </div>

      <div className={styles["secondaryControls"]}>
        <div className={styles["selectorsGroup"]}>
          <SelectMenu
            label="حالة العمل:"
            labelPlacement="inline"
            labelIcon={<SlidersHorizontal aria-hidden="true" />}
            size="sm"
            value={statusFilter}
            onChange={(e) => {
              onStatusFilterChange(e.target.value as StatusFilter);
            }}
            aria-label="تصفية بحسب حالة العمل"
          >
            <option value="all">جميع الحالات</option>
            <option value="ongoing">مستمر</option>
            <option value="completed">مكتمل</option>
            <option value="hiatus">متوقف مؤقتًا</option>
            <option value="cancelled">ملغى</option>
            <option value="unavailable">غير متاح حاليًا</option>
          </SelectMenu>

          <SelectMenu
            label="الترتيب:"
            labelPlacement="inline"
            size="sm"
            value={sortOption}
            onChange={(e) => {
              onSortChange(e.target.value as SortOption);
            }}
            aria-label="ترتيب الأعمال"
          >
            <option value="default">الافتراضي</option>
            <option value="title-asc">العنوان (أ - ي)</option>
            <option value="title-desc">العنوان (ي - أ)</option>
            <option value="status">بحسب الحالة</option>
          </SelectMenu>
        </div>

        <div
          className={styles["viewModeToggle"]}
          role="group"
          aria-label="طريقة العرض"
        >
          <Button
            variant={viewMode === "grid" ? "subtle" : "secondary"}
            size="iconSm"
            active={viewMode === "grid"}
            aria-pressed={viewMode === "grid"}
            aria-label="عرض شبكي"
            onClick={() => {
              onViewModeChange("grid");
            }}
          >
            <LayoutGrid aria-hidden="true" />
          </Button>
          <Button
            variant={viewMode === "list" ? "subtle" : "secondary"}
            size="iconSm"
            active={viewMode === "list"}
            aria-pressed={viewMode === "list"}
            aria-label="عرض قائمة"
            onClick={() => {
              onViewModeChange("list");
            }}
          >
            <List aria-hidden="true" />
          </Button>
        </div>
      </div>
    </section>
  );
}
