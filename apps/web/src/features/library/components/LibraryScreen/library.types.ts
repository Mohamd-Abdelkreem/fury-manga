import type { LibraryListQuery } from "@fury/contracts";

import type { LibraryEntryView } from "../../model/library.state";

/**
 * The filter vocabulary is the wire vocabulary, so it is read from the shared
 * contract instead of being restated here.
 */
export type ContentTypeFilter = LibraryListQuery["contentType"];

export type StatusFilter = LibraryListQuery["status"];

export type SortOption = LibraryListQuery["sort"];

export type ViewMode = "grid" | "list";

export type LibraryCardWork = LibraryEntryView;
