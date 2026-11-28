import {
  COMMUNITY_DISCUSSION_PAGE_SIZE,
  discussionQuerySchema,
  type CommunityReceipt,
  type DiscussionTargetInput,
  type PublicDiscussionPage,
  type ViewerDiscussionPage,
} from "@fury/contracts";
import { Prisma } from "@fury/database";

import { resolveAppearanceWithArtwork } from "../appearance/effective-appearance.js";
import { parsePagination } from "../../core/pagination/index.js";
import { getCommunityReceipt } from "./community-command.js";
import {
  CommunityUnavailableException,
  parseCommunityInput,
} from "./community.errors.js";
import {
  mapCommunityPagination,
  mapPublicDiscussionComment,
  mapViewerDiscussionComment,
} from "./community.mapper.js";
import {
  countDiscussionComments,
  findEligibleDiscussionTarget,
  readCommunityAccount,
  readPublicDiscussionPage,
  readViewerDiscussionPage,
} from "./community.queries.js";
import { assertCommunityActor } from "./community.rules.js";
import type { CommunityDatabase } from "./community.types.js";

export class CommunityReadService {
  constructor(private readonly database: CommunityDatabase) {}

  async getReceipt(
    actorId: string,
    commandId: string,
  ): Promise<CommunityReceipt> {
    return getCommunityReceipt(this.database, actorId, commandId);
  }

  async listDiscussion(
    target: DiscussionTargetInput,
    page: number,
  ): Promise<PublicDiscussionPage> {
    const result = await this.database.$transaction(
      async (transaction) => {
        const { resolved, window, pagination } = await this.getDiscussionPage(
          transaction,
          target,
          page,
        );
        const comments =
          window.skip >= pagination.total
            ? []
            : await readPublicDiscussionPage(transaction, resolved, window);
        const artwork = await resolveAppearanceWithArtwork(
          transaction,
          comments.map(({ authorId }) => authorId),
        );
        return {
          target: resolved,
          items: comments.map((comment) =>
            mapPublicDiscussionComment(
              comment,
              resolved,
              artwork.get(comment.authorId)?.artwork,
            ),
          ),
          pagination,
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
    return result;
  }

  async listViewerDiscussion(
    actorId: string,
    target: DiscussionTargetInput,
    page: number,
  ): Promise<ViewerDiscussionPage> {
    const result = await this.database.$transaction(
      async (transaction) => {
        assertCommunityActor(await readCommunityAccount(transaction, actorId));
        const { resolved, window, pagination } = await this.getDiscussionPage(
          transaction,
          target,
          page,
        );
        const comments =
          window.skip >= pagination.total
            ? []
            : await readViewerDiscussionPage(
                transaction,
                resolved,
                window,
                actorId,
              );
        const artwork = await resolveAppearanceWithArtwork(
          transaction,
          comments.map(({ authorId }) => authorId),
        );
        return {
          target: resolved,
          items: comments.map((comment) =>
            mapViewerDiscussionComment(
              comment,
              actorId,
              resolved,
              artwork.get(comment.authorId)?.artwork,
            ),
          ),
          pagination,
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
    return result;
  }

  // Helper methods

  private async getDiscussionPage(
    transaction: Prisma.TransactionClient,
    target: DiscussionTargetInput,
    page: number,
  ) {
    const { page: validPage } = parseCommunityInput(
      discussionQuerySchema,
      { page },
      "query",
    );
    const window = parsePagination({
      page: validPage,
      limit: COMMUNITY_DISCUSSION_PAGE_SIZE,
    });
    const resolved = await findEligibleDiscussionTarget(transaction, target);
    if (resolved === null) throw new CommunityUnavailableException();
    const total = await countDiscussionComments(transaction, resolved);
    return {
      resolved,
      window,
      pagination: mapCommunityPagination(
        validPage,
        COMMUNITY_DISCUSSION_PAGE_SIZE,
        total,
      ),
    };
  }
}
