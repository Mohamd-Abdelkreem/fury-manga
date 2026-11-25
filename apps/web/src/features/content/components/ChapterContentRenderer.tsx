"use client";

import type { StructuredTextDocument } from "@fury/contracts";
import type { IllustratedPage } from "../model/progressive-images";
import { IllustratedChapterPages } from "./IllustratedChapterPages";
import { StructuredTextContent } from "./StructuredTextContent";

export function ChapterContentRenderer({
  pages,
  document,
  scopeKey = "preview",
}: Readonly<
  | { pages: readonly IllustratedPage[]; document?: never; scopeKey?: string }
  | {
      pages?: never;
      document: StructuredTextDocument | null;
      scopeKey?: string;
    }
>) {
  if (document !== undefined)
    return (
      <div aria-label="نص الفصل" dir="rtl" style={{ whiteSpace: "pre-wrap" }}>
        {document === null ? (
          <p>لا يوجد نص في هذه المسودة.</p>
        ) : (
          <StructuredTextContent document={document} />
        )}
      </div>
    );
  if (pages.length === 0) return <p>لا توجد صفحات للمعاينة.</p>;
  return (
    <IllustratedChapterPages
      key={`${scopeKey}:${pages.map((page) => page.id ?? page.assetId).join(":")}`}
      pages={pages}
      scopeKey={scopeKey}
    />
  );
}
