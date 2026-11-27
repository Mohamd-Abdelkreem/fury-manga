import type {
  CommunityAck,
  CommunityOperation,
  CommunityReceipt,
  CreateCommentInput,
  DeleteOwnCommentInput,
  DismissReportInput,
  DiscussionTargetInput,
  EditCommentInput,
  FileReportInput,
  PublicDiscussionPage,
  ResolveReportsInput,
  SetLikeInput,
  SetVisibilityInput,
  StartReviewInput,
} from "@fury/contracts";
import type { CommunityCommandReceipt, PrismaClient } from "@fury/database";

export type CommunityDatabase = Pick<PrismaClient, "$transaction">;

type CommunityCommandInputs = {
  createComment: { target: DiscussionTargetInput; input: CreateCommentInput };
  editComment: { target: { commentId: string }; input: EditCommentInput };
  deleteOwnComment: {
    target: { commentId: string };
    input: DeleteOwnCommentInput;
  };
  setLike: { target: { commentId: string }; input: SetLikeInput };
  fileReport: { target: { commentId: string }; input: FileReportInput };
  setVisibility: { target: { commentId: string }; input: SetVisibilityInput };
  startReview: { target: { reportId: string }; input: StartReviewInput };
  dismissReport: { target: { reportId: string }; input: DismissReportInput };
  resolveReports: { target: { commentId: string }; input: ResolveReportsInput };
};

export type CommunityCommandIntent = {
  [Operation in CommunityOperation]: Readonly<
    { operation: Operation } & CommunityCommandInputs[Operation]
  >;
}[CommunityOperation];

export type CommunityCommandEffect = Pick<
  CommunityAck,
  "commentId" | "reportId" | "version"
>;
export type CommunityCommandResult = Readonly<{
  ack: CommunityAck;
  replayed: boolean;
}>;
export type TerminalCommunityReceipt = Exclude<
  CommunityReceipt,
  { state: "unconfirmed" }
>;
export type CommunityReceiptRecord = Pick<
  CommunityCommandReceipt,
  | "commandId"
  | "operation"
  | "state"
  | "digest"
  | "commentId"
  | "reportId"
  | "version"
>;

export type DiscussionTarget = PublicDiscussionPage["target"];
export type CommunityWriteDependencies = Readonly<{
  createId: () => string;
  now: () => Date;
}>;
