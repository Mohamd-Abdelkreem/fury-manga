import { describe, expect, it } from "vitest";

import {
  READER_COMPLETION_THRESHOLD,
  computeReaderAnchorStatus,
  computeReaderBlockDigest,
  computeReaderContentToken,
  computeReaderDigest,
  computeReaderDocumentDigest,
  computeReaderPercentage,
  isReaderCompleted,
  readCanonicalText,
  resolveCanonicalTextBlock,
  type ReaderContentFacts,
} from "./reader.rules.js";
import type {
  ReaderLocatorRecord,
  ReaderReadingEdgeRecord,
} from "./reader.types.js";

const pageId = "11111111-1111-4111-8111-111111111111";
const assetId = "22222222-2222-4222-8222-222222222222";
const otherAssetId = "33333333-3333-4333-8333-333333333333";
const secondPageId = "44444444-4444-4444-8444-444444444444";
const digest = "a".repeat(64);
const otherDigest = "b".repeat(64);

const firstBlock = { type: "heading", level: 2, text: "مقدمة" };
const secondBlock = {
  type: "paragraph",
  content: [{ text: "محتوى الفقرة الأولى." }],
};

const document = {
  version: 1,
  blocks: [firstBlock, secondBlock],
};

const text = readCanonicalText(document);
if (text === null) throw new Error("The canonical text is required.");

const textContent: ReaderContentFacts = { kind: "text", text };

const firstPage = {
  pageId,
  assetId,
  sha256: digest,
  width: 800,
  height: 1200,
  byteLength: 1024,
};

const secondPage = {
  pageId: secondPageId,
  assetId: otherAssetId,
  sha256: otherDigest,
  width: 800,
  height: 1200,
  byteLength: 2048,
};

const illustrated: ReaderContentFacts = {
  kind: "illustrated",
  pages: [firstPage, secondPage],
};

const illustratedLocator: ReaderLocatorRecord = {
  kind: "illustrated",
  pageId,
  assetId,
  offset: 0.5,
};

const textLocator: ReaderLocatorRecord = {
  kind: "text",
  documentDigest: text.documentDigest,
  blockIndex: 1,
  blockDigest: computeReaderBlockDigest(secondBlock),
  offset: 0,
};

describe("P07 canonical text reading", () => {
  it("reads a canonical document and rejects an unsupported representation", () => {
    expect(text.document).toEqual(document);
    expect(text.documentDigest).toMatch(/^[0-9a-f]{64}$/u);
    expect(text.blocks).toEqual([
      { index: 0, digest: computeReaderBlockDigest(firstBlock) },
      { index: 1, digest: computeReaderBlockDigest(secondBlock) },
    ]);

    expect(readCanonicalText(null)).toBeNull();
    expect(
      readCanonicalText({
        version: 1,
        blocks: [{ type: "quote", text: "اقتباس" }],
      }),
    ).toBeNull();
    expect(
      readCanonicalText({
        version: 1,
        blocks: [{ type: "image", src: "https://example.test/a.png" }],
      }),
    ).toBeNull();
    expect(
      readCanonicalText({
        version: 1,
        blocks: [{ type: "paragraph", content: [{ text: "**خام**" }] }],
      }),
    ).not.toBeNull();
  });

  it("keeps a text leaf that looks like markup as ordinary text", () => {
    const rawLooking = readCanonicalText({
      version: 1,
      blocks: [
        { type: "paragraph", content: [{ text: "<script>alert(1)</script>" }] },
      ],
    });

    // The canonical document has no markup format, so such a leaf is literal
    // text rather than a representation the reader would have to interpret.
    expect(rawLooking).not.toBeNull();
    expect(rawLooking?.document).toEqual({
      version: 1,
      blocks: [
        { type: "paragraph", content: [{ text: "<script>alert(1)</script>" }] },
      ],
    });
  });
});

describe("P07 canonical document and block digests", () => {
  it("produces the same digest for the same content stored in another key order", () => {
    const reordered = { blocks: document.blocks, version: 1 };
    const reorderedText = readCanonicalText(reordered);

    expect(reorderedText).not.toBeNull();
    expect(reorderedText?.documentDigest).toBe(text.documentDigest);
    expect(reorderedText?.blocks.map((block) => block.digest)).toEqual(
      text.blocks.map((block) => block.digest),
    );
  });

  it("keeps a block digest stable while an unrelated block changes", () => {
    const edited = readCanonicalText({
      version: 1,
      blocks: [
        firstBlock,
        { type: "paragraph", content: [{ text: "نص آخر." }] },
      ],
    });

    expect(edited).not.toBeNull();
    expect(edited?.blocks[0]?.digest).toBe(text.blocks[0]?.digest);
    expect(edited?.blocks[1]?.digest).not.toBe(text.blocks[1]?.digest);
    expect(edited?.documentDigest).not.toBe(text.documentDigest);
  });

  it("computes the text content token as the canonical document digest", () => {
    expect(computeReaderContentToken(textContent)).toBe(text.documentDigest);
    expect(computeReaderDocumentDigest(text.document)).toBe(
      text.documentDigest,
    );
  });
});

describe("P07 canonical block resolution", () => {
  it("resolves the surviving block that relocated", () => {
    const relocated = readCanonicalText({
      version: 1,
      blocks: [
        { type: "paragraph", content: [{ text: "فقرة تمهيدية." }] },
        firstBlock,
        secondBlock,
      ],
    });
    expect(relocated).not.toBeNull();
    if (relocated === null) return;

    const index = resolveCanonicalTextBlock(
      relocated,
      computeReaderBlockDigest(secondBlock),
    );
    expect(index).toBe(2);
  });

  it("does not resolve an ambiguous duplicate block", () => {
    const duplicated = readCanonicalText({
      version: 1,
      blocks: [firstBlock, secondBlock, secondBlock],
    });
    expect(duplicated).not.toBeNull();
    if (duplicated === null) return;

    expect(
      resolveCanonicalTextBlock(
        duplicated,
        computeReaderBlockDigest(secondBlock),
      ),
    ).toBeNull();
  });

  it("does not resolve a block that no longer exists", () => {
    expect(
      resolveCanonicalTextBlock(text, computeReaderDigest("0".repeat(64))),
    ).toBeNull();
  });
});

describe("P07 reader anchor status", () => {
  it("keeps an illustrated position valid while its page and asset still match", () => {
    expect(computeReaderAnchorStatus(illustratedLocator, illustrated)).toBe(
      "valid",
    );
  });

  it("changes an illustrated position when its page or its asset is gone", () => {
    const retiredPage: ReaderContentFacts = {
      kind: "illustrated",
      pages: [secondPage],
    };
    const replacedAsset: ReaderContentFacts = {
      kind: "illustrated",
      pages: [{ ...firstPage, assetId: otherAssetId }, secondPage],
    };

    expect(computeReaderAnchorStatus(illustratedLocator, retiredPage)).toBe(
      "changed",
    );
    expect(computeReaderAnchorStatus(illustratedLocator, replacedAsset)).toBe(
      "changed",
    );
  });

  it("keeps a text position valid while the document and the block still match", () => {
    expect(computeReaderAnchorStatus(textLocator, textContent)).toBe("valid");
  });

  it("keeps a text position valid when its block survived a document change", () => {
    const edited = readCanonicalText({
      version: 1,
      blocks: [
        { type: "paragraph", content: [{ text: "فقرة تمهيدية." }] },
        secondBlock,
      ],
    });
    expect(edited).not.toBeNull();
    if (edited === null) return;

    expect(
      computeReaderAnchorStatus(textLocator, { kind: "text", text: edited }),
    ).toBe("valid");
  });

  it("changes a text position when its block is gone or ambiguous", () => {
    const removed = readCanonicalText({
      version: 1,
      blocks: [firstBlock],
    });
    const duplicated = readCanonicalText({
      version: 1,
      blocks: [firstBlock, secondBlock, secondBlock],
    });
    expect(removed).not.toBeNull();
    expect(duplicated).not.toBeNull();
    if (removed === null || duplicated === null) return;

    expect(
      computeReaderAnchorStatus(textLocator, { kind: "text", text: removed }),
    ).toBe("changed");
    expect(
      computeReaderAnchorStatus(textLocator, {
        kind: "text",
        text: duplicated,
      }),
    ).toBe("changed");
  });

  it("changes a position whose content kind no longer matches", () => {
    expect(computeReaderAnchorStatus(illustratedLocator, textContent)).toBe(
      "changed",
    );
    expect(computeReaderAnchorStatus(textLocator, illustrated)).toBe("changed");
  });
});

describe("P07 reader percentage", () => {
  const illustratedEdge: ReaderReadingEdgeRecord = {
    kind: "illustrated",
    pageId,
    assetId,
    fraction: 0.5,
  };

  it("computes the illustrated percentage from the current page order", () => {
    expect(computeReaderPercentage(illustratedEdge, illustrated)).toBe(25);
  });

  it("computes the text percentage from the canonical block order", () => {
    expect(
      computeReaderPercentage(
        { kind: "text", blockIndex: 1, fraction: 0 },
        textContent,
      ),
    ).toBe(50);
    expect(
      computeReaderPercentage(
        { kind: "text", blockIndex: 0, fraction: 0.5 },
        textContent,
      ),
    ).toBe(25);
  });

  it("has no percentage for a reached content that is not the current content", () => {
    expect(
      computeReaderPercentage(
        { kind: "illustrated", pageId: "not-a-page", assetId, fraction: 0 },
        illustrated,
      ),
    ).toBeNull();
    expect(
      computeReaderPercentage(
        { kind: "text", blockIndex: 9, fraction: 0 },
        textContent,
      ),
    ).toBeNull();
    expect(computeReaderPercentage(illustratedEdge, textContent)).toBeNull();
  });
});

describe("P07 reader completion", () => {
  it("completes a Chapter at the threshold and not below it", () => {
    expect(READER_COMPLETION_THRESHOLD).toBe(75);
    expect(isReaderCompleted(75)).toBe(true);
    expect(isReaderCompleted(100)).toBe(true);
    expect(isReaderCompleted(74.999)).toBe(false);
  });
});
