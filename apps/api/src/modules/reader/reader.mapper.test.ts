import { describe, expect, it } from "vitest";

import { ReaderInvariantException } from "./reader.errors.js";
import {
  buildReaderContentFacts,
  mapReaderContent,
  mapReaderDescriptor,
  mapReaderOpenData,
  mapReaderProgress,
  mapReaderResume,
  mapReaderSaveData,
  readStoredLocator,
} from "./reader.mapper.js";
import type {
  ReaderChapterRow,
  ReaderPageRow,
  ReaderProgressRow,
  ReaderVisitRow,
  ReaderWorkRow,
} from "./reader.queries.js";
import { readCanonicalText } from "./reader.rules.js";

const chapterId = "11111111-1111-4111-8111-111111111111";
const workId = "22222222-2222-4222-8222-222222222222";
const pageId = "33333333-3333-4333-8333-333333333333";
const assetId = "44444444-4444-4444-8444-444444444444";
const commandId = "55555555-5555-4555-8555-555555555555";
const visitId = "66666666-6666-4666-8666-666666666666";
const digest = "a".repeat(64);
const workSlug = "example-work";

const locator = {
  kind: "illustrated" as const,
  pageId,
  assetId,
  offset: 0.25,
};

const progressRow: ReaderProgressRow = {
  id: "77777777-7777-4777-8777-777777777777",
  userId: "88888888-8888-4888-8888-888888888888",
  chapterId,
  version: 7,
  locator,
  percentage: 42.5,
  completedAt: new Date("2026-11-02T10:00:00.000Z"),
  acceptedOrder: 3n,
  updatedAt: new Date("2026-11-03T11:30:00.000Z"),
  lastCommandId: commandId,
  lastCommandHash: digest,
};

const workRow: ReaderWorkRow = {
  id: workId,
  title: "Example Work",
  slug: workSlug,
  type: "MANGA",
  author: "  ",
};

const chapterRow: ReaderChapterRow = {
  id: chapterId,
  workId,
  number: 3,
  title: "الفصل الثالث",
  contentType: "ILLUSTRATED",
  publishedAt: new Date("2026-10-01T00:00:00.000Z"),
  textContent: null,
};

describe("P07 reader stored locator", () => {
  it("reads a stored locator that satisfies the shared contract", () => {
    expect(readStoredLocator(locator)).toEqual(locator);
  });

  it("rejects a stored locator that no longer satisfies the shared contract", () => {
    expect(() => readStoredLocator({ kind: "audio" })).toThrow(
      ReaderInvariantException,
    );
    expect(() => readStoredLocator(null)).toThrow(ReaderInvariantException);
  });
});

describe("P07 reader progress projection", () => {
  it("projects an absent position as the none state", () => {
    expect(mapReaderProgress(workSlug, null, null)).toEqual({ state: "none" });
  });

  it("keeps a changed anchor a saved position with its authoritative version", () => {
    const projected = mapReaderProgress(workSlug, progressRow, "changed");

    expect(projected.state).toBe("saved");
    if (projected.state !== "saved") return;
    expect(projected.version).toBe(7);
    expect(projected.anchorStatus).toBe("changed");
    expect(projected.chapterId).toBe(chapterId);
    expect(projected.workSlug).toBe(workSlug);
    expect(projected.completedAt).toBe("2026-11-02T10:00:00.000Z");
    expect(projected.updatedAt).toBe("2026-11-03T11:30:00.000Z");
  });

  it("rejects an inconsistent position and anchor pair", () => {
    expect(() => mapReaderProgress(workSlug, null, "valid")).toThrow(
      ReaderInvariantException,
    );
    expect(() => mapReaderProgress(workSlug, progressRow, null)).toThrow(
      ReaderInvariantException,
    );
  });
});

describe("P07 reader save acknowledgement", () => {
  it("distinguishes a saved change from an unchanged and a replayed one", () => {
    for (const outcome of ["saved", "unchanged", "replayed"] as const) {
      const projected = mapReaderSaveData(
        outcome,
        workSlug,
        progressRow,
        "valid",
      );
      expect(projected.outcome).toBe(outcome);
      expect(projected.progress.state).toBe("saved");
    }
  });
});

describe("P07 reader visit acknowledgement", () => {
  it("carries the visit identity and the server occurrence time only", () => {
    const visit: ReaderVisitRow = {
      id: "99999999-9999-4999-8999-999999999999",
      userId: progressRow.userId,
      chapterId,
      visitId,
      occurredAt: new Date("2026-11-04T12:00:00.000Z"),
    };

    expect(mapReaderOpenData(visit)).toEqual({
      visitId,
      occurredAt: "2026-11-04T12:00:00.000Z",
    });
  });
});

describe("P07 reader resume projection", () => {
  it("projects an absent position as the none state", () => {
    expect(
      mapReaderResume({
        progress: null,
        anchorStatus: null,
        eligibleChapter: null,
      }),
    ).toEqual({ state: "none" });
  });

  it("projects an eligible Chapter as an available destination", () => {
    const projected = mapReaderResume({
      progress: progressRow,
      anchorStatus: "valid",
      eligibleChapter: { workSlug, chapterNumber: 3 },
    });

    expect(projected.state).toBe("available");
    if (projected.state !== "available") return;
    expect(projected.destination).toEqual({
      chapterId,
      chapterNumber: 3,
      locator,
    });
    expect(projected.anchorStatus).toBe("valid");
    expect(projected.version).toBe(7);
  });

  it("projects a changed anchor as an available destination without a locator", () => {
    const projected = mapReaderResume({
      progress: progressRow,
      anchorStatus: "changed",
      eligibleChapter: { workSlug, chapterNumber: 3 },
    });

    expect(projected.state).toBe("available");
    if (projected.state !== "available") return;
    expect(projected.destination.locator).toBeNull();
    expect(projected.anchorStatus).toBe("changed");
  });

  it("projects a Chapter that is no longer eligible as the truthful unavailable state", () => {
    const projected = mapReaderResume({
      progress: progressRow,
      anchorStatus: "changed",
      eligibleChapter: null,
    });

    expect(projected).toEqual({
      state: "unavailable",
      historyPresent: true,
      completed: true,
    });
    expect(Object.keys(projected)).toHaveLength(3);
  });
});

describe("P07 reader content facts", () => {
  const pageRow: ReaderPageRow = {
    id: pageId,
    position: 1,
    mediaReferences: [
      {
        asset: {
          id: assetId,
          status: "AVAILABLE",
          mediaClass: "CHAPTER_PAGE",
          scope: "ADMIN",
          width: 800,
          height: 1200,
          byteLength: 1024,
          sha256: digest,
        },
      },
    ],
  };

  it("builds the illustrated facts from the asset that serves the page", () => {
    expect(
      buildReaderContentFacts({ ...chapterRow, contentType: "ILLUSTRATED" }, [
        pageRow,
      ]),
    ).toEqual({
      kind: "illustrated",
      pages: [
        {
          pageId,
          assetId,
          sha256: digest,
          width: 800,
          height: 1200,
          byteLength: 1024,
        },
      ],
    });
  });

  it("builds the text facts from the canonical document", () => {
    const document = {
      version: 1,
      blocks: [{ type: "heading", level: 2, text: "مقدمة" }],
    };

    const facts = buildReaderContentFacts(
      {
        ...chapterRow,
        contentType: "TEXT",
        textContent: document,
      },
      [],
    );

    expect(facts).not.toBeNull();
    if (facts === null || facts.kind !== "text") return;
    expect(facts.text.document).toEqual(document);
    expect(facts.text.documentDigest).toMatch(/^[0-9a-f]{64}$/u);
    expect(facts.text.blocks).toHaveLength(1);
  });

  it("rejects a page and a text Chapter that carry no complete facts", () => {
    expect(() =>
      buildReaderContentFacts({ ...chapterRow, contentType: "ILLUSTRATED" }, [
        { ...pageRow, mediaReferences: [] },
      ]),
    ).toThrow(ReaderInvariantException);
    expect(
      buildReaderContentFacts(
        { ...chapterRow, contentType: "TEXT", textContent: null },
        [],
      ),
    ).toBeNull();
  });

  it("reports that a text Chapter has no canonical projection", () => {
    expect(
      buildReaderContentFacts(
        {
          ...chapterRow,
          contentType: "TEXT",
          textContent: {
            version: 1,
            blocks: [{ type: "quote", text: "اقتباس" }],
          },
        },
        [],
      ),
    ).toBeNull();
  });
});

describe("P07 reader content projection", () => {
  it("projects the illustrated pages without a private page URL", () => {
    const projected = mapReaderContent({
      kind: "illustrated",
      pages: [
        {
          pageId,
          assetId,
          sha256: digest,
          width: 800,
          height: 1200,
          byteLength: 1024,
        },
      ],
    });

    expect(projected).toEqual({
      contentType: "illustrated",
      pages: [{ pageId, assetId, width: 800, height: 1200, byteLength: 1024 }],
    });
  });

  it("projects the text content from the canonical text", () => {
    const canonical = readCanonicalText({
      version: 1,
      blocks: [{ type: "heading", level: 2, text: "مقدمة" }],
    });
    expect(canonical).not.toBeNull();
    if (canonical === null) return;

    const projected = mapReaderContent({ kind: "text", text: canonical });

    expect(projected.contentType).toBe("text");
    if (projected.contentType !== "text") return;
    expect(projected.document).toEqual({
      version: 1,
      blocks: [{ type: "heading", level: 2, text: "مقدمة" }],
    });
    expect(projected.documentDigest).toBe(canonical.documentDigest);
    expect(projected.blocks).toEqual(canonical.blocks);
  });
});

describe("P07 reader descriptor projection", () => {
  it("carries the identity, the displayed data and the eligible neighbours", () => {
    const projected = mapReaderDescriptor({
      work: workRow,
      chapter: chapterRow,
      contentToken: digest,
      content: {
        contentType: "illustrated",
        pages: [
          {
            pageId,
            assetId,
            width: 800,
            height: 1200,
            byteLength: 1024,
          },
        ],
      },
      previousChapter: { number: 2, title: "الفصل الثاني" },
      nextChapter: null,
    });

    expect(projected.workSlug).toBe(workSlug);
    expect(projected.workTitle).toBe("Example Work");
    expect(projected.workType).toBe("manga");
    expect(projected.authorName).toBeNull();
    expect(projected.chapterId).toBe(chapterId);
    expect(projected.chapterNumber).toBe(3);
    expect(projected.chapterTitle).toBe("الفصل الثالث");
    expect(projected.contentToken).toBe(digest);
    expect(projected.previousChapter).toEqual({
      chapterNumber: 2,
      title: "الفصل الثاني",
    });
    expect(projected.nextChapter).toBeNull();
    expect(Object.keys(projected)).not.toContain("pageUrl");
  });

  it("carries the displayed author when the Work has one", () => {
    const projected = mapReaderDescriptor({
      work: { ...workRow, author: "مؤلف" },
      chapter: chapterRow,
      contentToken: digest,
      content: { contentType: "illustrated", pages: [] },
      previousChapter: null,
      nextChapter: null,
    });

    expect(projected.authorName).toBe("مؤلف");
  });
});
