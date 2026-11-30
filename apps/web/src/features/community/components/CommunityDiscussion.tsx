"use client";

import {
  CircleCheck,
  Flag,
  Pencil,
  Send,
  ThumbsUp,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type Dispatch,
  type FocusEvent,
  type ReactNode,
  type RefObject,
  type SetStateAction,
  type SubmitEvent,
} from "react";
import {
  reportReasonSchema,
  type CommunityOperation,
  type CommunityReceipt,
  type DiscussionTargetInput,
  type PublicComment,
  type ViewerComment,
} from "@fury/contracts";

import { useDecorationBorder } from "@/features/media/hooks/use-decoration-border";
import { IdentityArtwork } from "@/features/account/components/IdentityArtwork/IdentityArtwork";
import { commentRenditionPath } from "@/features/account/model/appearance-renditions";
import { sanitizeReturnPath } from "@/features/auth/utils/safe-return-path";
import { cn } from "@/lib/utils";
import illustrated from "@/features/story/components/CommentsSection/CommentsSection.module.css";
import textStyles from "@/features/text-stories/components/TextDiscussion/TextDiscussion.module.css";
import { useDiscussion, useDiscussionActions } from "../hooks/community.hooks";
import {
  communityScope,
  createInterruptedDraftState,
  useCommunityAccess,
} from "../hooks/community.access";
import {
  classifyDiscussionSessionFailure,
  CommunityError,
} from "../model/community.errors";
import { discussionIdentity } from "../model/community.keys";
import {
  communityActionLabels,
  communityAccountDenied,
  communityFeedback,
  communityRateLimitMessage,
  communityReceiptFeedback,
  closedCommunityAction,
  discussionSessionFailure,
  rolledBackCommunityAction,
  rolledBackCommunityClosure,
  staleCommunityAction,
  unavailableCommunityTarget,
  unconfirmedCommunityAction,
  type CommunityFeedback,
} from "../model/community.feedback";

const reasons = {
  abuse: "إساءة",
  inappropriate: "محتوى غير لائق",
  spoiler: "حرق الأحداث",
  spam: "رسائل مزعجة",
  other: "سبب آخر",
} as const;

type Actions = ReturnType<typeof useDiscussionActions>;
type DiscussionFeedback = CommunityFeedback & {
  confirmedOperation?: CommunityOperation | undefined;
};
const commentSuccessClass = cn(
  "form-notice",
  illustrated["commentSuccessNotice"],
);

function discussionReceiptFeedback(
  receipt: CommunityReceipt,
): DiscussionFeedback {
  return {
    message: communityReceiptFeedback(receipt),
    confirmedOperation:
      receipt.state === "committed" ? receipt.ack.operation : undefined,
  };
}

function useAutoDismissEditConfirmation<T extends DiscussionFeedback>(
  feedback: T | null,
  setFeedback: Dispatch<SetStateAction<T | null>>,
  status: RefObject<HTMLParagraphElement | null>,
  fallbackFocus: RefObject<HTMLElement | null>,
) {
  useLayoutEffect(() => {
    if (feedback?.confirmedOperation !== "editComment") return;
    const timer = window.setTimeout(() => {
      const notice = status.current;
      if (notice !== null && document.activeElement === notice)
        fallbackFocus.current?.focus({ preventScroll: true });
      setFeedback((current) => (current === feedback ? null : current));
    }, 2_000);
    return () => {
      window.clearTimeout(timer);
    };
  }, [feedback, setFeedback, status, fallbackFocus]);
}

type RecoveryActions = Pick<
  Actions,
  "pending" | "readReceipt" | "closeAttempt" | "retry"
>;

function isOwnerWrite(operation: CommunityOperation | undefined) {
  return operation === "editComment" || operation === "deleteOwnComment";
}

function showsRecovery({ operation, sending }: Actions["pending"][number]) {
  return !sending || (operation !== "setLike" && !isOwnerWrite(operation));
}

const focusedReports = new WeakMap<
  QueryClient,
  { commandId: string; node: HTMLElement }
>();

function clearReportFocus(client: QueryClient, event: FocusEvent<HTMLElement>) {
  if (
    event.relatedTarget !== null &&
    focusedReports.get(client)?.node === event.currentTarget
  ) {
    focusedReports.delete(client);
  }
}

function useReportConfirmationFocus(
  commandId: string | undefined,
  status: RefObject<HTMLParagraphElement | null>,
  pending: boolean,
) {
  const client = useQueryClient();
  useLayoutEffect(() => {
    const previous = focusedReports.get(client);
    if (
      commandId !== undefined &&
      !pending &&
      previous?.commandId === commandId &&
      !previous.node.isConnected &&
      document.activeElement === document.body
    ) {
      status.current?.focus();
    }
  }, [client, commandId, pending, status]);

  return {
    onFocus: (event: FocusEvent<HTMLParagraphElement>) => {
      if (commandId !== undefined) {
        focusedReports.set(client, { commandId, node: event.currentTarget });
      }
    },
    onBlur: (event: FocusEvent<HTMLParagraphElement>) => {
      clearReportFocus(client, event);
    },
  };
}

export function CommunityRecovery({
  actions,
  onReceipt,
  onFailure,
  focusAfterRecovery,
  fallbackRecoveryFocus,
}: {
  actions: RecoveryActions;
  onReceipt: (receipt: CommunityReceipt, operation: CommunityOperation) => void;
  onFailure: (error: unknown, operation: CommunityOperation) => void;
  focusAfterRecovery?: RefObject<HTMLElement | null>;
  fallbackRecoveryFocus?: RefObject<HTMLElement | null>;
}) {
  const client = useQueryClient();
  const [completedControl, setCompletedControl] =
    useState<HTMLButtonElement | null>(null);
  useEffect(() => {
    if (
      completedControl !== null &&
      !completedControl.isConnected &&
      document.activeElement === document.body
    ) {
      const outcome = focusAfterRecovery?.current;
      (outcome?.isConnected
        ? outcome
        : fallbackRecoveryFocus?.current
      )?.focus();
    }
  }, [completedControl, focusAfterRecovery, fallbackRecoveryFocus]);

  const recoverable = actions.pending.filter(showsRecovery);
  if (recoverable.length === 0) return null;
  return (
    <div>
      {recoverable.map((entry) => {
        const record = entry.reportId ?? entry.commentId;
        const labelId = `community-attempt-${entry.commandId}`;
        const recover = (
          control: HTMLButtonElement,
          action: RecoveryActions["readReceipt"],
        ) => {
          if (entry.busy) return;
          const wasFocused = document.activeElement === control;
          if (
            wasFocused &&
            action === actions.readReceipt &&
            entry.operation === "fileReport"
          )
            focusedReports.set(client, {
              commandId: entry.commandId,
              node: control,
            });
          const readControl = control
            .closest('[role="group"]')
            ?.querySelector<HTMLButtonElement>("[data-community-receipt-read]");
          const stillOwnsFocus = () =>
            wasFocused &&
            (document.activeElement === control ||
              (!control.isConnected &&
                document.activeElement === document.body));
          void action(entry.commandId).then(
            (receipt) => {
              if (
                receipt.state === "unconfirmed" &&
                entry.rolledBack &&
                !entry.closureNeedsRead
              )
                return;
              if (
                (focusAfterRecovery !== undefined ||
                  fallbackRecoveryFocus !== undefined) &&
                receipt.state !== "unconfirmed" &&
                stillOwnsFocus()
              ) {
                setCompletedControl(control);
              }
              onReceipt(receipt, entry.operation);
            },
            (failure: unknown) => {
              if (action === actions.retry && stillOwnsFocus()) {
                if (readControl?.isConnected) readControl.focus();
                setCompletedControl(control);
              }
              if (
                failure instanceof CommunityError &&
                failure.operation === "closeAttempt" &&
                failure.certainty === "rolled-back"
              )
                return;
              onFailure(failure, entry.operation);
            },
          );
        };
        return (
          <div key={entry.commandId} role="group" aria-labelledby={labelId}>
            <p id={labelId}>
              {communityActionLabels[entry.operation]}
              {record === undefined ? null : (
                <>
                  {" "}
                  · <bdi>{record}</bdi>
                </>
              )}
            </p>
            <p role="status">
              {entry.busy
                ? "جارٍ تنفيذ الإجراء…"
                : entry.closureNeedsRead
                  ? rolledBackCommunityClosure
                  : entry.rolledBack
                    ? rolledBackCommunityAction
                    : unconfirmedCommunityAction}
            </p>
            <button
              type="button"
              className="button button--small"
              aria-disabled={entry.busy}
              data-community-receipt-read=""
              onBlur={(event) => {
                clearReportFocus(client, event);
              }}
              onClick={(event) => {
                recover(event.currentTarget, actions.readReceipt);
              }}
            >
              تحقّق من حالة الإجراء
            </button>
            {entry.canRetry || entry.retrying ? (
              <button
                type="button"
                className="button button--small"
                aria-disabled={entry.busy}
                onClick={(event) => {
                  recover(event.currentTarget, actions.retry);
                }}
              >
                أعد محاولة الإجراء
              </button>
            ) : null}
            <button
              type="button"
              className="button button--small"
              aria-disabled={entry.busy || entry.closureNeedsRead}
              onClick={(event) => {
                if (!entry.closureNeedsRead) {
                  recover(event.currentTarget, actions.closeAttempt);
                }
              }}
            >
              أغلق المحاولة السابقة
            </button>
          </div>
        );
      })}
    </div>
  );
}

type InlineDraft = {
  kind: "edit" | "report";
  reviewedVersion: number;
  text: string;
  reason: string;
};

type DiscussionDrafts = {
  owner: { identity: string | null };
  scope: string | null;
  text: string;
  inline: ReadonlyMap<string, InlineDraft>;
};

const noInlineDrafts: ReadonlyMap<string, InlineDraft> = new Map();
const workDraftsByClient = new WeakMap<
  QueryClient,
  { path: string; drafts: DiscussionDrafts }
>();

const useInterruptedDiscussionDraft =
  createInterruptedDraftState<DiscussionDrafts>();

function hasDiscussionDrafts(drafts: DiscussionDrafts): boolean {
  return drafts.text !== "" || drafts.inline.size !== 0;
}

type DraftBinding = {
  drafts: DiscussionDrafts;
  update: (
    scope: string,
    change: (current: DiscussionDrafts) => DiscussionDrafts,
  ) => void;
};

const DiscussionDraftContext = createContext<DraftBinding | null>(null);

function DiscussionDraftAccess({
  identity,
  scope,
  onAccessLost,
}: {
  identity: string;
  scope: string;
  onAccessLost: () => void;
}) {
  const access = useCommunityAccess("viewer");
  const currentScope = communityScope(access, identity);
  useLayoutEffect(() => {
    if (currentScope !== scope) onAccessLost();
  }, [currentScope, scope, onAccessLost]);
  return null;
}

export function DiscussionDraftBoundary({
  target,
  children,
  workPath,
}: {
  target: DiscussionTargetInput | null;
  children: ReactNode;
  workPath?: string;
}) {
  const client = useQueryClient();
  const identity = target === null ? null : discussionIdentity(target);
  const [drafts, setDrafts] = useInterruptedDiscussionDraft(
    "viewer",
    target?.kind === "chapter" && identity !== null
      ? `discussion:${identity}`
      : null,
    () => {
      const saved = workDraftsByClient.get(client);
      if (
        workPath !== undefined &&
        saved?.path === workPath &&
        identity !== null &&
        saved.drafts.owner.identity === identity
      )
        return saved.drafts;
      return {
        owner: { identity },
        scope: null,
        text: "",
        inline: noInlineDrafts,
      };
    },
    identity ?? undefined,
  );
  const { owner } = drafts;
  if (owner.identity !== identity)
    setDrafts({
      owner: { identity },
      scope: null,
      text: "",
      inline: noInlineDrafts,
    });
  useLayoutEffect(() => {
    if (workPath === undefined) return;
    if (hasDiscussionDrafts(drafts)) {
      workDraftsByClient.set(client, { path: workPath, drafts });
    } else if (workDraftsByClient.get(client)?.path === workPath) {
      workDraftsByClient.delete(client);
    }
  }, [client, drafts, workPath]);
  useLayoutEffect(() => {
    if (workPath === undefined) return;
    return () => {
      // A Next.js refresh can remount the Work page at the same pathname.
      queueMicrotask(() => {
        if (
          window.location.pathname !== workPath &&
          workDraftsByClient.get(client)?.path === workPath
        )
          workDraftsByClient.delete(client);
      });
    };
  }, [client, workPath]);

  const update = useCallback<DraftBinding["update"]>(
    (scope, change) => {
      setDrafts((current) => {
        if (current.owner !== owner) return current;
        return change(
          scope === current.scope
            ? current
            : { owner, scope, text: "", inline: noInlineDrafts },
        );
      });
    },
    [owner, setDrafts],
  );
  return (
    <DiscussionDraftContext value={{ drafts, update }}>
      {identity !== null &&
      drafts.scope !== null &&
      hasDiscussionDrafts(drafts) ? (
        <DiscussionDraftAccess
          identity={identity}
          scope={drafts.scope}
          onAccessLost={() => {
            setDrafts((current) =>
              current.owner === owner && current.scope === drafts.scope
                ? {
                    owner: { identity },
                    scope: null,
                    text: "",
                    inline: noInlineDrafts,
                  }
                : current,
            );
          }}
        />
      ) : null}
      {children}
    </DiscussionDraftContext>
  );
}

type CardProps = {
  comment: PublicComment;
  viewer: ViewerComment | undefined;
  actions: Actions;
  text: boolean;
  onRemoved: (feedback: DiscussionFeedback, restoreFocus: boolean) => void;
  onOffPageFeedback: (feedback: DiscussionFeedback) => void;
  inlineDraft: InlineDraft | undefined;
  updateInlineDraft: (draft: InlineDraft | null) => void;
  readFailed: boolean;
  publicCount: number | undefined;
};

const displayDate = new Intl.DateTimeFormat("ar", {
  dateStyle: "medium",
  timeZone: "UTC",
});

function DiscussionCard({
  comment,
  viewer,
  actions,
  text,
  onRemoved,
  onOffPageFeedback,
  inlineDraft,
  updateInlineDraft,
  readFailed,
  publicCount,
}: CardProps) {
  const form =
    viewer === undefined ||
    inlineDraft === undefined ||
    (inlineDraft.kind === "edit"
      ? !viewer.isOwn
      : viewer.isOwn || viewer.hasActiveReport)
      ? null
      : inlineDraft;
  const draft = form?.text ?? "";
  const reason = form?.reason ?? "";
  const [feedback, setFeedback] = useState<
    (DiscussionFeedback & { likeFeedback?: boolean }) | null
  >(null);
  const [confirmedEdit, setConfirmedEdit] = useState<{
    version: number;
    body: string;
  } | null>(null);
  const editBeforeRead =
    viewer?.isOwn &&
    comment === viewer &&
    confirmedEdit !== null &&
    viewer.version < confirmedEdit.version
      ? confirmedEdit
      : null;
  const commentBody = editBeforeRead?.body ?? comment.body;
  const [confirmedLike, setConfirmedLike] = useState<{
    version: number;
    message: string;
  } | null>(null);
  const likeAwaitingRead =
    confirmedLike !== null &&
    viewer !== undefined &&
    viewer.likeVersion < confirmedLike.version;
  const likeReadFailed = likeAwaitingRead && readFailed;
  const confirmedReport =
    actions.confirmedReport?.commentId === comment.id
      ? actions.confirmedReport
      : undefined;
  const visibleFeedback: DiscussionFeedback | null = likeReadFailed
    ? { message: confirmedLike.message, confirmedOperation: "setLike" }
    : confirmedReport !== undefined &&
        (feedback === null || feedback.message === unconfirmedCommunityAction)
      ? discussionReceiptFeedback({ state: "committed", ack: confirmedReport })
      : feedback;
  const fieldId = useId();
  const textarea = useRef<HTMLTextAreaElement>(null);
  const reasonSelect = useRef<HTMLSelectElement>(null);
  const cardContent = useRef<HTMLDivElement>(null);
  const editor = useRef<HTMLFormElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const status = useRef<HTMLParagraphElement>(null);
  const reportFocus = useReportConfirmationFocus(
    confirmedReport?.commandId,
    status,
    actions.pending.some(
      ({ commandId }) => commandId === confirmedReport?.commandId,
    ),
  );
  const restoreStatusFocus = useRef(false);
  const submittedFrom = useRef<Element | null>(null);
  const likeSubmittedFrom = useRef<Element | null>(null);
  const rememberFocus = (container: HTMLElement | null) => {
    const active = document.activeElement;
    submittedFrom.current = container?.contains(active) ? active : null;
  };
  useLayoutEffect(() => {
    if (
      viewer !== undefined &&
      !readFailed &&
      inlineDraft !== undefined &&
      form === null
    ) {
      updateInlineDraft(null);
    }
  }, [viewer, readFailed, inlineDraft, form, updateInlineDraft]);
  useLayoutEffect(() => {
    if (!restoreStatusFocus.current) return;
    restoreStatusFocus.current = false;
    if (document.activeElement === document.body)
      status.current?.focus({
        preventScroll: feedback?.confirmedOperation === "editComment",
      });
  }, [feedback]);
  const cardAttempts = actions.pending.filter(
    (entry) => entry.commentId === comment.id,
  );
  const likeSending = cardAttempts.some(
    (entry) => entry.operation === "setLike" && entry.sending,
  );
  const ownerWriteSending = cardAttempts.some(
    (entry) => entry.sending && isOwnerWrite(entry.operation),
  );
  const busy = cardAttempts.some(showsRecovery);
  const actionDisabled = busy || readFailed;
  const actionBlocked = actionDisabled || ownerWriteSending;
  const needsReview =
    form !== null &&
    viewer !== undefined &&
    form.reviewedVersion !== (editBeforeRead?.version ?? viewer.version);
  const savedEdit =
    !needsReview && visibleFeedback?.confirmedOperation === "editComment";
  useAutoDismissEditConfirmation(
    savedEdit ? feedback : null,
    setFeedback,
    status,
    cardContent,
  );
  const takeSubmittedFocus = (operation?: CommunityOperation) => {
    const submitted =
      operation === "setLike" ? likeSubmittedFrom : submittedFrom;
    const active = document.activeElement;
    const source = submitted.current;
    submitted.current = null;
    return source !== null && (active === source || active === document.body);
  };
  const notifyRemoval = (
    outcome: DiscussionFeedback,
    submittedFocus: boolean,
  ) => {
    updateInlineDraft(null);
    onRemoved(
      outcome,
      submittedFocus ||
        cardContent.current?.contains(document.activeElement) === true,
    );
  };
  const done = (receipt: CommunityReceipt, operation?: CommunityOperation) => {
    const outcome = discussionReceiptFeedback(receipt);
    const { message } = outcome;
    const restoreFocus = takeSubmittedFocus(
      receipt.state === "committed" ? receipt.ack.operation : operation,
    );
    if (receipt.state === "committed" && receipt.ack.operation === "setLike") {
      if (cardContent.current === null) {
        onOffPageFeedback(outcome);
        return;
      }
      setConfirmedLike({ version: receipt.ack.version, message });
      if (operation === undefined) {
        setFeedback((current) => (current?.likeFeedback ? null : current));
        return;
      }
    }
    if (
      receipt.state === "committed" &&
      receipt.ack.operation === "deleteOwnComment"
    ) {
      notifyRemoval(outcome, restoreFocus);
      return;
    }
    if (cardContent.current === null) {
      if (message !== "") onOffPageFeedback(outcome);
    } else {
      setFeedback({
        ...outcome,
        likeFeedback: operation === "setLike",
      });
    }
    if (receipt.state !== "committed") return;
    if (
      receipt.ack.operation === "editComment" ||
      receipt.ack.operation === "fileReport"
    ) {
      if (restoreFocus || editor.current?.contains(document.activeElement)) {
        if (
          receipt.ack.operation === "editComment" &&
          opener.current?.disabled === false
        )
          opener.current.focus({ preventScroll: true });
        else restoreStatusFocus.current = true;
      }
      updateInlineDraft(null);
    }
  };
  const setFailure = (
    failure: CommunityFeedback,
    cause?: unknown,
    operation?: CommunityOperation,
  ) => {
    const restoreFocus = takeSubmittedFocus(operation);
    if (
      cause instanceof CommunityError &&
      cause.code === "COMMUNITY_UNAVAILABLE"
    ) {
      notifyRemoval(failure, restoreFocus);
      return;
    }
    if (cardContent.current === null) {
      onOffPageFeedback(failure);
      return;
    }
    setFeedback({ ...failure, likeFeedback: operation === "setLike" });
    if (
      !restoreFocus &&
      document.activeElement !== document.body &&
      !editor.current?.contains(document.activeElement)
    )
      return;
    if (failure.field === "body.reason") reasonSelect.current?.focus();
    if (failure.field === "body.text" || failure.field === "body.description")
      textarea.current?.focus();
  };
  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (viewer === undefined || form === null || actionBlocked || needsReview)
      return;
    rememberFocus(editor.current);
    if (form.kind === "edit") {
      void actions
        .editComment(comment.id, {
          text: draft,
          expectedVersion: form.reviewedVersion,
        })
        .then(
          (receipt) => {
            if (
              receipt.state === "committed" &&
              receipt.ack.version !== null &&
              cardContent.current !== null
            )
              setConfirmedEdit({
                version: receipt.ack.version,
                body: draft.trim(),
              });
            done(receipt);
          },
          (failure: unknown) => {
            setFailure(
              communityFeedback(failure, "editComment", { text: draft }),
              failure,
            );
          },
        );
    } else {
      const parsedReason = reportReasonSchema.safeParse(reason);
      if (!parsedReason.success) {
        setFailure({
          field: "body.reason",
          message:
            reason === ""
              ? "اختر سبب البلاغ."
              : "اختر سببًا من الأسباب المتاحة.",
        });
        return;
      }
      void actions
        .fileReport(comment.id, {
          reason: parsedReason.data,
          description: draft,
          expectedVersion: form.reviewedVersion,
        })
        .then(done, (failure: unknown) => {
          setFailure(
            communityFeedback(failure, "fileReport", {
              reason,
              description: draft,
            }),
            failure,
          );
        });
    }
  };
  const liked = !likeReadFailed && viewer?.liked === true;
  const likeCount = likeReadFailed ? publicCount : comment.likeCount;
  const likeCountLabel =
    likeCount === undefined ? "" : ` (${String(likeCount)})`;
  const unlikeLabel = "إلغاء الإعجاب";
  const actionClass = text
    ? "button button--small button--ghost"
    : illustrated["actionBtn"];
  const content = (
    <>
      <div
        className={text ? textStyles["avatar"] : illustrated["avatar"]}
        aria-hidden="true"
      >
        <IdentityArtwork
          initials={Array.from(comment.authorName)[0] ?? ""}
          size={50}
          photo={comment.avatar ? commentRenditionPath(comment.avatar) : null}
          frame={comment.frame ? commentRenditionPath(comment.frame) : null}
          authenticated={Boolean(
            (comment.avatar ?? comment.frame)?.path.startsWith(
              "/community/me/",
            ),
          )}
        />
      </div>
      <div
        ref={cardContent}
        tabIndex={-1}
        className={text ? undefined : illustrated["commentContent"]}
      >
        <p className={text ? textStyles["meta"] : illustrated["commentMeta"]}>
          <strong className={text ? undefined : illustrated["userName"]}>
            {comment.authorName}
          </strong>
          <time
            className={text ? undefined : illustrated["commentDate"]}
            dateTime={comment.createdAt}
          >
            {displayDate.format(new Date(comment.createdAt))}
          </time>
        </p>
        <p className={text ? textStyles["body"] : illustrated["text"]}>
          {commentBody}
        </p>
        <div className={illustrated["actions"]}>
          {viewer !== undefined ? (
            <>
              <button
                type="button"
                className={actionClass}
                aria-pressed={likeReadFailed ? undefined : viewer.liked}
                aria-disabled={
                  ownerWriteSending ||
                  likeSending ||
                  likeAwaitingRead ||
                  undefined
                }
                disabled={actionDisabled}
                onClick={(event) => {
                  if (actionBlocked || likeSending || likeAwaitingRead) return;
                  likeSubmittedFrom.current =
                    document.activeElement === event.currentTarget
                      ? event.currentTarget
                      : null;
                  void actions
                    .setLike(comment.id, {
                      liked: !viewer.liked,
                      expectedLikeVersion: viewer.likeVersion,
                    })
                    .then(done, (failure: unknown) => {
                      setFailure(
                        communityFeedback(failure, "setLike"),
                        failure,
                        "setLike",
                      );
                    });
                }}
              >
                <ThumbsUp size={14} aria-hidden="true" />{" "}
                <span className={illustrated["likeLabel"]}>
                  <span>
                    {liked ? unlikeLabel : "إعجاب"}
                    {likeCountLabel}
                  </span>
                  <span
                    aria-hidden="true"
                    className={illustrated["likeLabelReserve"]}
                  >
                    {unlikeLabel}
                    {likeCountLabel}
                  </span>
                </span>
              </button>
              {viewer.isOwn ? (
                <>
                  <button
                    type="button"
                    className={actionClass}
                    ref={opener}
                    aria-disabled={ownerWriteSending || undefined}
                    disabled={actionDisabled}
                    onClick={() => {
                      if (actionBlocked || form?.kind === "edit") return;
                      updateInlineDraft({
                        kind: "edit",
                        reviewedVersion:
                          editBeforeRead?.version ?? viewer.version,
                        text: commentBody,
                        reason: "",
                      });
                      setFeedback(null);
                    }}
                  >
                    <Pencil size={14} aria-hidden="true" /> تعديل
                  </button>
                  <button
                    type="button"
                    className={actionClass}
                    aria-disabled={ownerWriteSending || undefined}
                    disabled={actionDisabled}
                    onClick={(event) => {
                      if (actionBlocked) return;
                      rememberFocus(event.currentTarget);
                      void actions
                        .deleteOwnComment(comment.id, {
                          expectedVersion:
                            editBeforeRead?.version ?? viewer.version,
                        })
                        .then(done, (failure: unknown) => {
                          setFailure(
                            communityFeedback(failure, "deleteOwnComment"),
                            failure,
                          );
                        });
                    }}
                  >
                    <Trash2 size={14} aria-hidden="true" /> حذف
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className={actionClass}
                  ref={opener}
                  aria-disabled={ownerWriteSending || undefined}
                  disabled={actionDisabled || viewer.hasActiveReport}
                  onClick={() => {
                    if (actionBlocked || form?.kind === "report") return;
                    updateInlineDraft({
                      kind: "report",
                      reviewedVersion: viewer.version,
                      text: "",
                      reason: "",
                    });
                    setFeedback(null);
                  }}
                >
                  <Flag size={14} aria-hidden="true" />{" "}
                  {viewer.hasActiveReport ? "بلاغ قيد المراجعة" : "إبلاغ"}
                </button>
              )}
            </>
          ) : (
            <span>إعجاب ({comment.likeCount})</span>
          )}
        </div>
        {form !== null && viewer !== undefined ? (
          <form
            ref={editor}
            className={text ? textStyles["form"] : illustrated["commentForm"]}
            onSubmit={submit}
          >
            {form.kind === "report" ? (
              <>
                <label htmlFor={`${fieldId}-reason`}>سبب البلاغ</label>
                <select
                  ref={reasonSelect}
                  id={`${fieldId}-reason`}
                  value={reason}
                  disabled={busy || ownerWriteSending}
                  aria-invalid={feedback?.field === "body.reason"}
                  aria-describedby={
                    feedback?.field === "body.reason"
                      ? `${fieldId}-status`
                      : undefined
                  }
                  onChange={(event) => {
                    updateInlineDraft({ ...form, reason: event.target.value });
                  }}
                >
                  <option value="">اختر سبب البلاغ</option>
                  {reportReasonSchema.options.map((key) => (
                    <option key={key} value={key}>
                      {reasons[key]}
                    </option>
                  ))}
                </select>
              </>
            ) : null}
            <label htmlFor={fieldId}>
              {form.kind === "edit" ? "تعديل التعليق" : "وصف البلاغ"}
            </label>
            <textarea
              ref={textarea}
              id={fieldId}
              value={draft}
              readOnly={busy || ownerWriteSending}
              rows={3}
              className={text ? undefined : illustrated["inlineEditor"]}
              aria-invalid={
                feedback?.field === "body.text" ||
                feedback?.field === "body.description"
              }
              aria-describedby={
                feedback?.field === "body.text" ||
                feedback?.field === "body.description"
                  ? `${fieldId}-status`
                  : undefined
              }
              onChange={(event) => {
                updateInlineDraft({ ...form, text: event.target.value });
              }}
            />
            <div
              className={
                text ? textStyles["formFooter"] : illustrated["formFooter"]
              }
            >
              <button
                type="submit"
                className={actionClass}
                aria-disabled={ownerWriteSending || undefined}
                disabled={actionDisabled || needsReview}
              >
                {form.kind === "edit" ? "حفظ التعديل" : "إرسال البلاغ"}
              </button>
              {needsReview ? (
                <button
                  type="button"
                  className={actionClass}
                  aria-disabled={ownerWriteSending || undefined}
                  disabled={actionDisabled}
                  onClick={() => {
                    if (actionBlocked) return;
                    updateInlineDraft({
                      ...form,
                      reviewedVersion:
                        editBeforeRead?.version ?? viewer.version,
                    });
                    setFeedback(null);
                  }}
                >
                  راجعت أحدث نسخة
                </button>
              ) : null}
              <button
                type="button"
                className={actionClass}
                aria-disabled={ownerWriteSending || undefined}
                disabled={busy}
                onClick={() => {
                  if (ownerWriteSending) return;
                  if (opener.current?.disabled === false)
                    opener.current.focus();
                  else cardContent.current?.focus();
                  updateInlineDraft(null);
                  setFeedback(null);
                }}
              >
                إلغاء
              </button>
            </div>
          </form>
        ) : null}
        {needsReview || visibleFeedback?.message ? (
          <p
            id={`${fieldId}-status`}
            ref={status}
            tabIndex={-1}
            role="status"
            className={savedEdit ? commentSuccessClass : undefined}
            {...reportFocus}
          >
            {savedEdit ? <CircleCheck size={14} aria-hidden="true" /> : null}
            {needsReview
              ? visibleFeedback?.confirmedOperation !== undefined ||
                visibleFeedback?.message === closedCommunityAction
                ? `${visibleFeedback.message} ${staleCommunityAction}`
                : staleCommunityAction
              : visibleFeedback?.message}
          </p>
        ) : null}
        <CommunityRecovery
          actions={{
            ...actions,
            pending: cardAttempts,
          }}
          onReceipt={done}
          focusAfterRecovery={status}
          fallbackRecoveryFocus={cardContent}
          onFailure={(failure, operation) => {
            setFailure(
              communityFeedback(failure, "getReceipt"),
              failure,
              operation,
            );
          }}
        />
      </div>
    </>
  );
  return comment.decoration ? (
    <DecoratedCommentCard
      text={text}
      path={commentRenditionPath(comment.decoration)}
      authenticated={comment.decoration.path.startsWith("/community/me/")}
    >
      {content}
    </DecoratedCommentCard>
  ) : (
    <CommentCardSurface text={text}>{content}</CommentCardSurface>
  );
}

function CommentCardSurface({
  text,
  style,
  children,
}: Readonly<{
  text: boolean;
  style?: ReturnType<typeof useDecorationBorder>;
  children: ReactNode;
}>) {
  return text ? (
    <li style={style}>{children}</li>
  ) : (
    <article className={illustrated["commentCard"]} style={style}>
      {children}
    </article>
  );
}

function DecoratedCommentCard({
  text,
  path,
  authenticated,
  children,
}: Readonly<{
  text: boolean;
  path: string;
  authenticated: boolean;
  children: ReactNode;
}>) {
  const style = useDecorationBorder(path, authenticated);
  return (
    <CommentCardSurface text={text} style={style}>
      {children}
    </CommentCardSurface>
  );
}

function DiscussionContent({
  target,
  text,
  actions,
  reads,
  page,
  setPage,
  binding,
  session,
  sessionDenied,
}: {
  target: DiscussionTargetInput;
  text: boolean;
  actions: Actions;
  reads: ReturnType<typeof useDiscussion>;
  page: number;
  setPage: (page: number) => void;
  binding: DraftBinding;
  session: ReturnType<typeof useCommunityAccess>["session"];
  sessionDenied: boolean;
}) {
  const { drafts, update } = binding;
  const scope = actions.scope;
  const draft = drafts.scope === scope ? drafts.text : "";
  const inlineDrafts = drafts.scope === scope ? drafts.inline : noInlineDrafts;
  const setDraft = (text: string) => {
    if (scope !== null) update(scope, (current) => ({ ...current, text }));
  };
  const updateInlineDraft = (id: string, next: InlineDraft | null) => {
    if (scope === null) return;
    update(scope, (current) => {
      if (next === null && !current.inline.has(id)) return current;
      const inline = new Map(current.inline);
      if (next === null) inline.delete(id);
      else inline.set(id, next);
      return { ...current, inline };
    });
  };
  const [feedback, setFeedback] = useState<DiscussionFeedback | null>(null);
  const fieldId = useId();
  const formField = useRef<HTMLTextAreaElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const outcomeRef = useRef<HTMLParagraphElement>(null);
  useAutoDismissEditConfirmation(feedback, setFeedback, outcomeRef, headingRef);
  const pathname = usePathname();
  const returnPath =
    target.kind === "chapter" ? sanitizeReturnPath(pathname) : null;
  const sessionFailure = classifyDiscussionSessionFailure(session.error);
  const sessionMessage =
    sessionFailure?.code === "RATE_LIMIT_EXCEEDED"
      ? communityRateLimitMessage(sessionFailure.retryAfterSeconds)
      : !sessionDenied && session.isError
        ? discussionSessionFailure
        : null;
  const isConfirmedGuest =
    !sessionDenied &&
    session.isSuccess &&
    session.data === null &&
    session.fetchStatus === "idle";
  const viewerPage =
    sessionDenied || actions.scope === null ? undefined : reads.viewer.data;
  const viewerReadFailed = reads.viewer.isError;
  const currentViewerPage =
    !viewerReadFailed &&
    !reads.viewer.isFetching &&
    viewerPage?.pagination.page === page
      ? viewerPage
      : undefined;
  const publicPage = reads.public.data;
  const currentPublicPage =
    actions.scope === null &&
    reads.public.isSuccess &&
    reads.public.fetchStatus === "idle" &&
    publicPage?.pagination.page === page
      ? publicPage
      : undefined;
  const totalPages = (currentViewerPage ?? currentPublicPage)?.pagination
    .totalPages;
  const lastPage = Math.max(1, totalPages ?? 1);
  useLayoutEffect(() => {
    if (
      scope === null ||
      currentViewerPage === undefined ||
      lastPage !== 1 ||
      page !== 1 ||
      inlineDrafts.size === 0
    )
      return;
    const visible = new Set(currentViewerPage.items.map(({ id }) => id));
    update(scope, (current) => {
      const eligible = [...current.inline].filter(([id]) => visible.has(id));
      return eligible.length < current.inline.size
        ? { ...current, inline: new Map(eligible) }
        : current;
    });
  }, [scope, currentViewerPage, lastPage, page, inlineDrafts.size, update]);
  useLayoutEffect(() => {
    if (totalPages !== undefined && page > lastPage) setPage(lastPage);
  }, [totalPages, page, lastPage, setPage]);
  const discussion = viewerReadFailed
    ? (reads.public.data ?? (viewerPage?.items.length ? viewerPage : undefined))
    : (viewerPage ?? reads.public.data);
  const readFailure = reads.unavailable
    ? unavailableCommunityTarget
    : reads.public.isError && (discussion === undefined || viewerReadFailed)
      ? communityFeedback(reads.public.error, "listDiscussion").message
      : reads.authorityDenial === "UNAUTHORIZED"
        ? null
        : reads.authorityDenial === "FORBIDDEN"
          ? communityAccountDenied
          : reads.viewer.isError
            ? communityFeedback(reads.viewer.error, "listViewerDiscussion")
                .message
            : null;
  const isBusy = actions.pending.some(
    (entry) => entry.operation === "createComment",
  );
  const label = target.kind === "chapter" ? "الفصل" : "العمل";
  const done = (receipt: CommunityReceipt) => {
    setFeedback(discussionReceiptFeedback(receipt));
    if (receipt.state !== "committed") return;
    switch (receipt.ack.operation) {
      case "createComment":
        setDraft("");
        setPage(1);
        break;
      case "editComment":
      case "deleteOwnComment":
      case "fileReport":
        updateInlineDraft(receipt.ack.commentId, null);
        break;
    }
  };
  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (viewerPage === undefined || viewerReadFailed || isBusy) return;
    void actions
      .createComment({ text: draft })
      .then(done, (failure: unknown) => {
        const correction = communityFeedback(failure, "createComment", {
          text: draft,
        });
        setFeedback(correction);
        if (correction.field === "body.text") formField.current?.focus();
      });
  };
  const cards = discussion?.items.map((comment) => (
    <DiscussionCard
      key={comment.id}
      comment={comment}
      viewer={viewerPage?.items.find((row) => row.id === comment.id)}
      actions={actions}
      text={text}
      readFailed={viewerReadFailed}
      publicCount={
        reads.public.isFetching
          ? undefined
          : reads.public.data?.items.find((row) => row.id === comment.id)
              ?.likeCount
      }
      inlineDraft={inlineDrafts.get(comment.id)}
      updateInlineDraft={(draft) => {
        updateInlineDraft(comment.id, draft);
      }}
      onRemoved={(outcome, restoreFocus) => {
        if (restoreFocus) headingRef.current?.focus({ preventScroll: true });
        setFeedback(outcome);
      }}
      onOffPageFeedback={setFeedback}
    />
  ));
  const report = actions.confirmedReport;
  const offPageReport =
    report !== undefined &&
    !discussion?.items.some(({ id }) => id === report.commentId);
  const offPageReportFocus = useReportConfirmationFocus(
    offPageReport ? report.commandId : undefined,
    outcomeRef,
    actions.pending.some(({ commandId }) => commandId === report?.commandId),
  );
  const visibleFeedback =
    offPageReport &&
    (feedback === null || feedback.message === unconfirmedCommunityAction)
      ? discussionReceiptFeedback({ state: "committed", ack: report })
      : feedback;
  const showCommentSuccess = isOwnerWrite(visibleFeedback?.confirmedOperation);
  const heading = (
    <h2
      id={`${fieldId}-heading`}
      ref={headingRef}
      tabIndex={-1}
      className={text ? undefined : illustrated["title"]}
    >
      تعليقات {label}
    </h2>
  );
  return (
    <section
      className={text ? textStyles["section"] : illustrated["section"]}
      aria-labelledby={`${fieldId}-heading`}
    >
      {text ? (
        <header>
          <span aria-hidden="true" />
          {heading}
        </header>
      ) : (
        <div className={illustrated["header"]}>
          <div className={illustrated["accentBar"]} aria-hidden="true" />
          {heading}
        </div>
      )}
      {sessionDenied || sessionMessage !== null ? (
        <p role="status">
          {sessionDenied ? communityAccountDenied : null}
          {sessionDenied && sessionMessage !== null ? " " : null}
          {sessionMessage}{" "}
          <button
            type="button"
            className="button button--small"
            aria-disabled={session.isFetching}
            onClick={() => {
              if (!session.isFetching) void session.refetch();
            }}
          >
            إعادة المحاولة
          </button>
        </p>
      ) : null}
      {viewerPage !== undefined ? (
        <form
          onSubmit={submit}
          className={text ? textStyles["form"] : illustrated["commentForm"]}
        >
          {text ? <label htmlFor={fieldId}>أضف تعليقًا</label> : null}
          <textarea
            ref={formField}
            id={fieldId}
            value={draft}
            readOnly={isBusy}
            rows={3}
            onChange={(event) => {
              setDraft(event.target.value);
            }}
            aria-label={text ? undefined : `اكتب تعليقًا على ${label}`}
            aria-invalid={feedback?.field === "body.text"}
            aria-describedby={
              feedback?.field === "body.text" ? `${fieldId}-status` : undefined
            }
            placeholder={
              text ? "شارك انطباعك عن العمل" : `شاركنا رأيك حول ${label}…`
            }
            className={text ? undefined : illustrated["textarea"]}
          />
          <div
            className={
              text ? textStyles["formFooter"] : illustrated["formFooter"]
            }
          >
            <button
              type="submit"
              className={
                text ? "button button--small" : illustrated["submitBtn"]
              }
              disabled={isBusy || viewerReadFailed}
            >
              <Send aria-hidden="true" />
              {text ? "إضافة تعليق" : "إرسال تعليق"}
            </button>
          </div>
        </form>
      ) : !sessionDenied &&
        (isConfirmedGuest || reads.authorityDenial === "UNAUTHORIZED") ? (
        <p role="status">
          <Link
            href={
              returnPath === null
                ? "/auth/login"
                : { pathname: "/auth/login", query: { returnTo: returnPath } }
            }
          >
            سجّل الدخول للمتابعة.
          </Link>
          {reads.authorityDenial === "UNAUTHORIZED" &&
          reads.viewer.canRefetch ? (
            <>
              {" "}
              <button
                type="button"
                className="button button--small"
                onClick={() => {
                  void reads.viewer.refetch();
                }}
              >
                إعادة المحاولة
              </button>
            </>
          ) : null}
        </p>
      ) : !sessionDenied &&
        session.data?.user.status === "PENDING_VERIFICATION" ? (
        <p role="status">أكّد بريدك الإلكتروني ثم أعد المحاولة.</p>
      ) : null}
      {visibleFeedback?.message ? (
        <p
          id={`${fieldId}-status`}
          role="status"
          ref={outcomeRef}
          tabIndex={-1}
          className={showCommentSuccess ? commentSuccessClass : undefined}
          {...offPageReportFocus}
        >
          {showCommentSuccess ? (
            <CircleCheck size={14} aria-hidden="true" />
          ) : null}
          {visibleFeedback.message}
        </p>
      ) : null}
      <CommunityRecovery
        actions={{
          ...actions,
          pending: actions.pending.filter(
            (entry) =>
              entry.operation === "createComment" ||
              !discussion?.items.some((row) => row.id === entry.commentId),
          ),
        }}
        onReceipt={done}
        focusAfterRecovery={outcomeRef}
        fallbackRecoveryFocus={headingRef}
        onFailure={(failure) => {
          setFeedback(communityFeedback(failure, "getReceipt"));
        }}
      />
      {readFailure !== null ? (
        <p role="status">
          {readFailure}{" "}
          <button
            className="button button--small"
            type="button"
            onClick={() => {
              void reads.public.refetch();
              void reads.viewer.refetch();
            }}
          >
            إعادة المحاولة
          </button>
        </p>
      ) : null}
      {discussion === undefined ? (
        readFailure === null ? (
          <p role="status">جارٍ تحميل التعليقات…</p>
        ) : null
      ) : discussion.items.length === 0 ? (
        <p className={textStyles["empty"]}>
          {page === 1
            ? "لا توجد تعليقات على هذا المحتوى بعد."
            : "لا توجد تعليقات في هذه الصفحة."}
        </p>
      ) : text ? (
        <ol className={textStyles["comments"]}>{cards}</ol>
      ) : (
        <div className={illustrated["commentsList"]}>{cards}</div>
      )}
      {page > 1 || discussion?.pagination.hasNextPage === true ? (
        <nav aria-label="صفحات التعليقات">
          <button
            type="button"
            className="button button--small"
            disabled={page <= 1}
            onClick={() => {
              setPage(page - 1);
            }}
          >
            الصفحة السابقة
          </button>
          <span> الصفحة {page} </span>
          <button
            type="button"
            className="button button--small"
            disabled={discussion?.pagination.hasNextPage !== true}
            onClick={() => {
              setPage(page + 1);
            }}
          >
            الصفحة التالية
          </button>
        </nav>
      ) : null}
    </section>
  );
}

export function CommunityDiscussion({
  target,
  text = false,
}: {
  target: DiscussionTargetInput;
  text?: boolean;
}) {
  const identity = discussionIdentity(target);
  const binding = useContext(DiscussionDraftContext);
  if (binding?.drafts.owner.identity !== identity) {
    return (
      <DiscussionDraftBoundary target={target}>
        <DiscussionTarget key={identity} target={target} text={text} />
      </DiscussionDraftBoundary>
    );
  }
  return <DiscussionTarget key={identity} target={target} text={text} />;
}

function DiscussionTarget({
  target,
  text,
}: {
  target: DiscussionTargetInput;
  text: boolean;
}) {
  const binding = useContext(DiscussionDraftContext);
  const actions = useDiscussionActions(target);
  const { session, sessionDenied } = useCommunityAccess("viewer");
  const [navigation, setNavigation] = useState({
    scope: actions.scope,
    page: 1,
  });
  if (navigation.scope !== actions.scope)
    setNavigation({ scope: actions.scope, page: 1 });
  const page = navigation.scope === actions.scope ? navigation.page : 1;
  const reads = useDiscussion(target, page);
  if (binding === null) throw new Error("Missing discussion draft boundary");
  return (
    <DiscussionContent
      key={actions.scope ?? "public"}
      target={target}
      text={text}
      actions={actions}
      reads={reads}
      page={page}
      binding={binding}
      session={session}
      sessionDenied={sessionDenied}
      setPage={(page) => {
        setNavigation({ scope: actions.scope, page });
      }}
    />
  );
}
