import type { ReaderDescriptor } from "@fury/contracts";
import { Prisma, UserStatus } from "@fury/database";

import { UnauthorizedException } from "../../core/errors/unauthorized.error.js";
import { MediaUnavailableException } from "../../infrastructure/media/media.errors.js";
import { readVerifiedMedia } from "../../infrastructure/media/media-read-integrity.js";
import type { MediaStorage } from "../../infrastructure/media/media-storage.js";
import {
  ReaderChapterUnavailableException,
  ReaderContentChangedException,
  ReaderContentUnavailableException,
  ReaderInvariantException,
} from "./reader.errors.js";
import {
  buildReaderContentFacts,
  mapReaderContent,
  mapReaderDescriptor,
} from "./reader.mapper.js";
import {
  findReaderActivePage,
  findReaderEligibleChapter,
  findReaderEligibleWork,
  findReaderNeighborChapter,
  listReaderChapterPages,
  readReaderOwnerState,
  type ReaderActivePageRow,
  type ReaderChapterRow,
  type ReaderWorkRow,
} from "./reader.queries.js";
import { computeReaderContentToken } from "./reader.rules.js";
import type { ReaderDatabase, ReaderPageContent } from "./reader.types.js";

export class ReaderContentService {
  constructor(
    private readonly database: ReaderDatabase,
    private readonly storage: Pick<MediaStorage, "read">,
  ) {}

  /**
   * Reads the protected descriptor of one Chapter.
   *
   * The account is rechecked, the Work and the Chapter are resolved through the
   * current published-catalog readiness facts, and the descriptor is built from
   * the content that is still active. An unknown, unpublished or unready target
   * is one indistinguishable not-found outcome, so the reader never discloses
   * which part of the identity did not resolve.
   */
  async getChapterDescriptor(
    userId: string,
    workSlug: string,
    chapterNumber: number,
  ): Promise<ReaderDescriptor> {
    const descriptor = await this.database.$transaction(
      async (transaction) => {
        await this.assertCurrentReader(transaction, userId);
        const work = await findReaderEligibleWork(transaction, workSlug);
        if (work === null) throw new ReaderChapterUnavailableException();
        const chapter = await findReaderEligibleChapter(
          transaction,
          work.id,
          chapterNumber,
        );
        if (chapter === null) throw new ReaderChapterUnavailableException();
        const descriptor = await this.buildDescriptor(
          transaction,
          work,
          chapter,
        );
        return descriptor;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
    return descriptor;
  }

  /**
   * Reads the bytes of one private illustrated page.
   *
   * The page is authorized before the bytes are read, the bytes are verified
   * against the persisted digest, and the current eligibility is rechecked after
   * the asynchronous read. Bytes that were already delivered cannot be revoked, so
   * the recheck happens before the bytes leave the service.
   */
  async getPageContent(
    userId: string,
    workSlug: string,
    chapterNumber: number,
    pageId: string,
    expectedAssetId: string,
  ): Promise<ReaderPageContent> {
    const authorized = await this.resolveAuthorizedPage(
      userId,
      workSlug,
      chapterNumber,
      pageId,
    );
    if (authorized.asset.id !== expectedAssetId) {
      throw new ReaderContentChangedException();
    }
    const bytes = await this.readVerifiedBytes(authorized.asset);
    const current = await this.resolveAuthorizedPage(
      userId,
      workSlug,
      chapterNumber,
      pageId,
    );
    if (current.asset.id !== expectedAssetId) {
      throw new ReaderContentChangedException();
    }
    const content = {
      pageId: authorized.pageId,
      assetId: authorized.asset.id,
      contentType: authorized.asset.contentType ?? "application/octet-stream",
      byteLength: bytes.length,
      bytes,
    };
    return content;
  }

  // Helper methods

  /**
   * Resolves the authorized page of an eligible Chapter. An unknown Work, an
   * ineligible Chapter and a page that is not an active page of that Chapter are
   * one indistinguishable outcome, so a reader cannot learn that the Chapter
   * resolved while the page did not.
   */
  private async resolveAuthorizedPage(
    userId: string,
    workSlug: string,
    chapterNumber: number,
    pageId: string,
  ): Promise<ReaderActivePageRow> {
    const authorized = await this.database.$transaction(
      async (transaction) => {
        await this.assertCurrentReader(transaction, userId);
        const work = await findReaderEligibleWork(transaction, workSlug);
        if (work === null) throw new ReaderChapterUnavailableException();
        const chapter = await findReaderEligibleChapter(
          transaction,
          work.id,
          chapterNumber,
        );
        if (chapter === null) throw new ReaderChapterUnavailableException();
        const page = await findReaderActivePage(
          transaction,
          chapter.id,
          pageId,
        );
        if (page === null) throw new ReaderChapterUnavailableException();
        return page;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
    return authorized;
  }

  /**
   * Reads the stored bytes and verifies them against the persisted digest. A
   * missing or corrupt file is an unavailable content, not a delivered page.
   */
  private async readVerifiedBytes(
    asset: ReaderActivePageRow["asset"],
  ): Promise<Buffer> {
    try {
      const bytes = await readVerifiedMedia(this.storage, asset);
      return bytes;
    } catch (error) {
      if (error instanceof MediaUnavailableException) {
        throw new ReaderContentUnavailableException();
      }
      throw error;
    }
  }

  /**
   * Builds the descriptor of one eligible Chapter from the content that is still
   * active. The neighbours are the eligible Chapters around it, ordered by the
   * canonical number and skipping a gap.
   */
  private async buildDescriptor(
    transaction: Prisma.TransactionClient,
    work: ReaderWorkRow,
    chapter: ReaderChapterRow,
  ): Promise<ReaderDescriptor> {
    const pages =
      chapter.contentType === "ILLUSTRATED"
        ? await listReaderChapterPages(transaction, chapter.id)
        : [];
    const facts = buildReaderContentFacts(chapter, pages);
    if (facts === null) {
      throw new ReaderInvariantException(
        "The stored text document does not satisfy the shared canonical document.",
      );
    }
    const [previousChapter, nextChapter] = await Promise.all([
      findReaderNeighborChapter(
        transaction,
        work.id,
        chapter.number,
        "previous",
      ),
      findReaderNeighborChapter(transaction, work.id, chapter.number, "next"),
    ]);
    const descriptor = mapReaderDescriptor({
      work,
      chapter,
      contentToken: computeReaderContentToken(facts),
      content: mapReaderContent(facts),
      previousChapter,
      nextChapter,
    });
    return descriptor;
  }

  private async assertCurrentReader(
    transaction: Prisma.TransactionClient,
    userId: string,
  ): Promise<void> {
    const owner = await readReaderOwnerState(transaction, userId);
    if (
      owner === null ||
      owner.status !== UserStatus.ACTIVE ||
      owner.emailVerifiedAt === null
    ) {
      throw new UnauthorizedException(
        "The account is unavailable. Sign in again.",
      );
    }
  }
}
