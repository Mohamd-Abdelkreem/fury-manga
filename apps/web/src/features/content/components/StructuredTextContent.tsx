"use client";

import Link from "next/link";
import type { Route } from "next";

import {
  structuredTextInlineSchema,
  type StructuredTextDocument,
} from "@fury/contracts";

/**
 * The canonical structured text of a Chapter.
 *
 * The interpretation belongs to one owner, so the administrator preview and the
 * private reader read the same blocks in the same way. The canonical document has
 * no quote, no image and no raw markup: only the heading, the list and the
 * paragraph exist, and a link is rendered only when the shared contract accepts
 * its target as a safe application path.
 */
export function StructuredTextContent({
  document,
}: Readonly<{ document: StructuredTextDocument }>) {
  return (
    <>
      {document.blocks.map((block, blockIndex) => {
        if (block.type === "heading") {
          return block.level === 2 ? (
            <h2 key={blockIndex}>{block.text}</h2>
          ) : (
            <h3 key={blockIndex}>{block.text}</h3>
          );
        }
        if (block.type === "list") {
          const items = block.items.map((item, itemIndex) => (
            <li key={itemIndex}>{item}</li>
          ));
          return block.ordered ? (
            <ol key={blockIndex}>{items}</ol>
          ) : (
            <ul key={blockIndex}>{items}</ul>
          );
        }
        return (
          <p key={blockIndex}>
            {block.content.map((inline, inlineIndex) => {
              const emphasized = inline.italic ? (
                <em>{inline.text}</em>
              ) : (
                inline.text
              );
              const styled = inline.bold ? (
                <strong>{emphasized}</strong>
              ) : (
                emphasized
              );
              const safeLink =
                inline.href !== undefined &&
                structuredTextInlineSchema.safeParse(inline).success;
              return safeLink ? (
                <Link key={inlineIndex} href={inline.href as Route}>
                  {styled}
                </Link>
              ) : (
                <span key={inlineIndex}>{styled}</span>
              );
            })}
          </p>
        );
      })}
    </>
  );
}
