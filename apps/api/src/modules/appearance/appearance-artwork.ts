import { createHash } from "node:crypto";

import type { AppearanceSlotKind, CommentArtwork } from "@fury/contracts";

import type { AppearanceRenditionSource } from "../../infrastructure/media/appearance-rendition.js";
import { appearanceGeometry } from "../../infrastructure/media/rendition-size.js";
import type { DiscussionTarget } from "../community/community.types.js";

export type ResolvedArtwork = AppearanceRenditionSource & {
  width: number;
  height: number;
  version: number;
  selectionVersion: number;
};
export type AppearanceArtwork = Partial<
  Record<AppearanceSlotKind, ResolvedArtwork>
>;

export const withArtworkVersion = (
  source: AppearanceRenditionSource,
  version: number,
  selectionVersion = version,
): ResolvedArtwork | undefined =>
  source.width === null || source.height === null || source.sha256 === null
    ? undefined
    : {
        ...source,
        width: source.width,
        height: source.height,
        version,
        selectionVersion,
      };

export const commentArtworkRevision = (
  commentId: string,
  kind: AppearanceSlotKind,
  artwork: ResolvedArtwork,
): string =>
  createHash("sha256")
    .update(
      [
        commentId,
        kind,
        artwork.id,
        artwork.version,
        artwork.selectionVersion,
      ].join(":"),
    )
    .digest("hex");

export const describeCommentArtwork = (
  target: DiscussionTarget,
  commentId: string,
  kind: AppearanceSlotKind,
  artwork: ResolvedArtwork | undefined,
): CommentArtwork | null => {
  if (!artwork) return null;
  const parent =
    target.kind === "chapter"
      ? `/community/me/works/${target.workSlug}/chapters/${target.chapterId}`
      : `/community/works/${target.workSlug}`;
  return {
    ...appearanceGeometry(
      kind,
      "display",
      { density: "1", layout: "standard" },
      artwork,
    ),
    purpose: "display",
    path: `${parent}/comments/${commentId}/appearance/${kind}`,
    revision: commentArtworkRevision(commentId, kind, artwork),
  };
};
