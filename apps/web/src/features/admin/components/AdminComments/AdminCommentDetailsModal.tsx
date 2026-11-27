"use client";

import { createInterruptedDraftState } from "@/features/community/hooks/community.access";
import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from "react";
import { Eye, EyeOff, MessageSquare, User, X } from "lucide-react";
import type { CommunityReceipt, ModerationEventView } from "@fury/contracts";

import { CommunityRecovery } from "@/features/community/components/CommunityDiscussion";
import {
  useModerationActions,
  useModerationDetail,
  useModerationDraft,
  useModerationQueue,
} from "@/features/community/hooks/moderation.hooks";
import {
  communityFeedback,
  communityReceiptFeedback,
  staleCommunityAction,
  type CommunityFeedback,
} from "@/features/community/model/community.feedback";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/Button/Button";
import { TextAreaInput } from "@/components/ui/FormInput/FormInput";
import { useAdminDialogFocus } from "../../hooks/use-admin-dialog-focus";
import {
  ADMIN_COMMENT_STATUS_LABELS,
  ADMIN_REPORT_REASON_LABELS,
  ADMIN_REPORT_RESOLUTION_LABELS,
  ADMIN_REPORT_STATUS_LABELS,
  presentAdminComment,
  presentAdminReport,
} from "../../types/admin.types";
import { AdminPagination } from "../AdminPagination/AdminPagination";
import styles from "./AdminComments.module.css";

const historyLabels: Record<ModerationEventView["kind"], string> = {
  hide: "إخفاء التعليق",
  restore: "استعادة التعليق",
  review: "بدء مراجعة البلاغ",
  resolve: "حل البلاغ",
  dismiss: "رفض البلاغ",
};
const historyDate = new Intl.DateTimeFormat("ar", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

function moderationLabel(
  status: ModerationEventView["from"] | ModerationEventView["to"],
) {
  return status === "visible" || status === "hidden"
    ? ADMIN_COMMENT_STATUS_LABELS[status]
    : ADMIN_REPORT_STATUS_LABELS[status];
}

const useInterruptedDetailHide = createInterruptedDraftState<number | null>();

export function AdminCommentDetailsModal({
  commentId,
  onClose,
  fallbackFocus,
}: {
  commentId: string;
  fallbackFocus: RefObject<HTMLInputElement | null>;
  onClose: () => void;
}) {
  const context = { kind: "comment", id: commentId } as const;
  const detail = useModerationDetail(context);
  const actions = useModerationActions(context);
  const draft = useModerationDraft(context, "detail-hide");
  const [hideVersion, setHideVersion] = useInterruptedDetailHide(
    "admin",
    `detail-hide:${commentId}`,
    () => null,
    `detail:comment:${commentId}`,
  );
  const pending = actions.pending.filter(
    (entry) => entry.operation === "setVisibility",
  );
  const [recoveryFeedback, setRecoveryFeedback] = useState("");
  const recoveryStatus = useRef<HTMLParagraphElement>(null);
  const { dialogRef, onDialogKeyDown } = useAdminDialogFocus({
    isOpen: true,
    onClose,
    fallbackFocus,
  });
  const heading = useId();
  const document =
    detail.data?.kind === "comment" ? detail.data.detail : undefined;
  return (
    <div
      className={styles["modalBackdrop"]}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby={heading}
    >
      <div
        ref={dialogRef}
        className={styles["modalContent"]}
        onKeyDown={onDialogKeyDown}
        tabIndex={-1}
        onClick={(event) => {
          event.stopPropagation();
        }}
      >
        <header className={styles["modalHeader"]}>
          <h2 className={styles["modalTitle"]} id={heading}>
            <MessageSquare size={18} aria-hidden="true" /> تفاصيل التعليق
          </h2>
          <Button
            variant="ghost"
            size="iconSm"
            className={styles["modalCloseBtn"]}
            onClick={onClose}
            aria-label="إغلاق النافذة"
          >
            <X size={18} />
          </Button>
        </header>
        {document !== undefined && detail.isError ? (
          <p role="status">
            {communityFeedback(detail.error, "getAdminComment").message}{" "}
            <Button
              variant="secondary"
              size="xs"
              onClick={() => {
                void detail.refetch();
              }}
            >
              إعادة المحاولة
            </Button>
          </p>
        ) : null}
        <div className={styles["modalBody"]}>
          {document ? (
            <CommentDetailBody
              actions={actions}
              dialogRef={dialogRef}
              pending={pending}
              draft={draft}
              hideVersion={hideVersion}
              setHideVersion={setHideVersion}
              readFailed={detail.isError}
              comment={presentAdminComment(
                document.comment,
                document.hiddenReason,
              )}
            />
          ) : (
            <>
              <p role="status">
                {detail.isError
                  ? communityFeedback(detail.error, "getAdminComment").message
                  : detail.isFetching
                    ? "جارٍ تحميل تفاصيل التعليق…"
                    : "تعذّر عرض تفاصيل التعليق بهذا الحساب."}
              </p>
              {detail.isError ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    void detail.refetch();
                  }}
                >
                  إعادة المحاولة
                </Button>
              ) : null}
            </>
          )}
          <CommunityRecovery
            actions={{ ...actions, pending }}
            focusAfterRecovery={recoveryStatus}
            onReceipt={(receipt) => {
              setRecoveryFeedback(communityReceiptFeedback(receipt));
              if (receipt.state === "committed") {
                draft.setValue("");
                setHideVersion(null);
              }
            }}
            onFailure={(failure) => {
              setRecoveryFeedback(
                communityFeedback(failure, "getReceipt").message,
              );
            }}
          />
          {actions.scope !== null && recoveryFeedback !== "" ? (
            <p role="status" ref={recoveryStatus} tabIndex={-1}>
              {recoveryFeedback}
            </p>
          ) : null}
        </div>
        <footer className={styles["modalFooter"]}>
          <Button variant="secondary" size="md" onClick={onClose}>
            إغلاق
          </Button>
        </footer>
      </div>
    </div>
  );
}

function CommentDetailBody({
  actions,
  dialogRef,
  pending,
  draft,
  hideVersion,
  setHideVersion,
  comment,
  readFailed,
}: {
  actions: ReturnType<typeof useModerationActions>;
  dialogRef: RefObject<HTMLDivElement | null>;
  pending: ReturnType<typeof useModerationActions>["pending"];
  draft: ReturnType<typeof useModerationDraft>;
  hideVersion: number | null;
  setHideVersion: (version: number | null) => void;
  readFailed: boolean;
  comment: ReturnType<typeof presentAdminComment>;
}) {
  const [reportsPage, setReportsPage] = useState(1);
  const [historyPage, setHistoryPage] = useState(1);
  const [feedback, setFeedback] = useState<CommunityFeedback | null>(null);
  const related = useModerationQueue({
    kind: "reports",
    filter: { commentId: comment.id, page: reportsPage },
  });
  const historyQuery = useModerationDetail({
    kind: "history",
    id: comment.id,
    page: historyPage,
  });
  const reports =
    related.data?.kind === "reports" ? related.data.page : undefined;
  const history =
    historyQuery.data?.kind === "history"
      ? historyQuery.data.detail
      : undefined;
  const reason = useRef<HTMLTextAreaElement>(null);
  const hideOpener = useRef<HTMLButtonElement>(null);
  const hideStatus = useRef<HTMLParagraphElement>(null);
  const movedToDialog = useRef(false);
  const focusAfterHideChange = useRef<"reason" | "opener" | "status" | null>(
    null,
  );
  const resultId = useId();
  const busy = pending.length !== 0 || actions.scope === null || readFailed;
  const needsReview = hideVersion !== null && hideVersion !== comment.version;
  useLayoutEffect(() => {
    const destination = focusAfterHideChange.current;
    if (destination === null) return;
    focusAfterHideChange.current = null;
    if (
      document.activeElement !== document.body &&
      !(
        destination === "status" && document.activeElement === dialogRef.current
      )
    )
      return;
    const control =
      destination === "reason"
        ? reason.current
        : destination === "opener"
          ? hideOpener.current
          : hideStatus.current;
    control?.focus();
  });
  const complete = (receipt: CommunityReceipt) => {
    setFeedback({ message: communityReceiptFeedback(receipt) });
    if (receipt.state === "committed") {
      draft.setValue("");
      setHideVersion(null);
    }
  };
  const setVisibility = (
    visibility: "hidden" | "visible",
    source: HTMLFormElement | HTMLButtonElement,
  ) => {
    if (busy) return;
    if (
      visibility === "hidden" &&
      (hideVersion === null || needsReview || comment.status !== "visible")
    )
      return;
    if (visibility === "visible" && comment.status !== "hidden") return;
    const input =
      visibility === "hidden"
        ? {
            visibility,
            expectedVersion: hideVersion ?? comment.version,
            reason: draft.value.trim() || "مخالف لسياسة التعليقات",
          }
        : { visibility, expectedVersion: comment.version };
    const submittedWithFocus = source.contains(document.activeElement);
    movedToDialog.current = visibility === "visible" && submittedWithFocus;
    // Native disabling can blur the submit button after the pending render.
    if (movedToDialog.current) dialogRef.current?.focus();
    else if (submittedWithFocus) reason.current?.focus();
    const focusResult = () => {
      const active = document.activeElement;
      if (
        (movedToDialog.current && active === dialogRef.current) ||
        (submittedWithFocus &&
          (source.contains(active) ||
            (!source.isConnected && active === document.body)))
      ) {
        focusAfterHideChange.current = "status";
      }
      movedToDialog.current = false;
    };
    void actions.setVisibility(comment.id, input).then(
      (receipt) => {
        focusResult();
        complete(receipt);
      },
      (failure: unknown) => {
        const correction = communityFeedback(failure, "setVisibility", {
          reason: draft.value,
        });
        if (movedToDialog.current) focusResult();
        setFeedback(correction);
        if (correction.field === "body.reason") reason.current?.focus();
      },
    );
  };

  return (
    <>
      <div className={styles["userCell"]}>
        <div className={styles["avatar"]}>
          <User size={14} aria-hidden="true" />
        </div>
        <div>
          <strong>{comment.userName}</strong>
          <div className={styles["userHandle"]}>@{comment.userId}</div>
        </div>
      </div>
      <div>
        {comment.workTitle} •{" "}
        {comment.chapterNumber === undefined
          ? "العمل"
          : `الفصل ${String(comment.chapterNumber)}`}
      </div>
      <span
        className={cn(
          styles["statusBadge"],
          comment.status === "visible"
            ? styles["statusActive"]
            : styles["statusHidden"],
        )}
      >
        {ADMIN_COMMENT_STATUS_LABELS[comment.status]}
      </span>
      <div>
        <strong>نص التعليق الكامل:</strong>
        <div className={styles["commentFullCard"]}>{comment.content}</div>
      </div>
      {comment.hiddenReason === undefined ? null : (
        <p>سبب الحجب: {comment.hiddenReason}</p>
      )}
      <section aria-label="البلاغات المقدمة ضد هذا التعليق">
        <h3>البلاغات المقدمة ضد هذا التعليق</h3>
        {reports ? (
          <>
            {reports.items.length === 0 ? (
              <p>لا توجد بلاغات في هذه الصفحة.</p>
            ) : (
              <ul>
                {reports.items.map(presentAdminReport).map((report) => (
                  <li key={report.id}>
                    {ADMIN_REPORT_REASON_LABELS[report.reason]} •{" "}
                    {report.reporterName} • {report.createdAt}
                  </li>
                ))}
              </ul>
            )}
            <AdminPagination
              currentPage={reportsPage}
              totalItems={reports.pagination.total}
              totalPages={reports.pagination.totalPages}
              itemsPerPage={reports.pagination.limit}
              onPageChange={setReportsPage}
              itemName="بلاغ"
            />
          </>
        ) : (
          <p role="status">
            {related.isError
              ? communityFeedback(related.error, "listAdminReports").message
              : "جارٍ تحميل البلاغات…"}
          </p>
        )}
        {related.isError ? (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              void related.refetch();
            }}
          >
            إعادة تحميل البلاغات
          </Button>
        ) : null}
      </section>
      <section aria-label="سجل الإشراف">
        <h3>سجل الإشراف</h3>
        {history ? (
          <>
            {history.items.length === 0 ? (
              <p>لا توجد إجراءات إشرافية في هذه الصفحة.</p>
            ) : (
              <ul>
                {history.items.map((event) => (
                  <li key={event.id}>
                    {historyLabels[event.kind]} • {event.actor.name} •{" "}
                    <time dateTime={event.at}>
                      {historyDate.format(new Date(event.at))}
                    </time>
                    <p>
                      {moderationLabel(event.from)} ←{" "}
                      {moderationLabel(event.to)}
                    </p>
                    {event.reason !== null ? (
                      <p>السبب: {event.reason}</p>
                    ) : null}
                    {event.outcome !== null ? (
                      <p>{ADMIN_REPORT_RESOLUTION_LABELS[event.outcome]}</p>
                    ) : null}
                    {event.note !== null ? <p>الملاحظة: {event.note}</p> : null}
                  </li>
                ))}
              </ul>
            )}
            <AdminPagination
              currentPage={historyPage}
              totalItems={history.pagination.total}
              totalPages={history.pagination.totalPages}
              itemsPerPage={history.pagination.limit}
              onPageChange={setHistoryPage}
              itemName="إجراء"
            />
          </>
        ) : (
          <p role="status">
            {historyQuery.isError
              ? communityFeedback(historyQuery.error, "listHistory").message
              : "جارٍ تحميل سجل الإشراف…"}
          </p>
        )}
        {historyQuery.isError ? (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              void historyQuery.refetch();
            }}
          >
            إعادة تحميل السجل
          </Button>
        ) : null}
      </section>
      {comment.status === "visible" && hideVersion !== null ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            setVisibility("hidden", event.currentTarget);
          }}
        >
          <TextAreaInput
            ref={reason}
            id={`${resultId}-reason`}
            label="سبب الإخفاء"
            value={draft.value}
            readOnly={pending.length !== 0}
            aria-invalid={feedback?.field === "body.reason"}
            aria-describedby={
              feedback?.field === "body.reason" ? resultId : undefined
            }
            onChange={(event) => {
              draft.setValue(event.target.value);
            }}
          />
          <Button
            type="submit"
            variant="dangerSolid"
            size="md"
            disabled={busy || needsReview}
          >
            تأكيد الإخفاء
          </Button>
          {needsReview ? (
            <Button
              variant="subtle"
              size="sm"
              disabled={busy}
              onClick={() => {
                setHideVersion(comment.version);
                setFeedback(null);
              }}
            >
              راجعت أحدث نسخة
            </Button>
          ) : null}
          <Button
            variant="secondary"
            size="md"
            onClick={(event) => {
              if (document.activeElement === event.currentTarget) {
                if (busy) {
                  movedToDialog.current = pending.length !== 0;
                  dialogRef.current?.focus();
                } else {
                  focusAfterHideChange.current = "opener";
                }
              }
              setHideVersion(null);
            }}
          >
            إلغاء
          </Button>
        </form>
      ) : comment.status === "visible" ? (
        <Button
          ref={hideOpener}
          variant="danger"
          size="md"
          disabled={
            pending.length !== 0 || actions.scope === null || readFailed
          }
          onClick={(event) => {
            if (document.activeElement === event.currentTarget)
              focusAfterHideChange.current = "reason";
            setHideVersion(comment.version);
            setFeedback(null);
          }}
        >
          <EyeOff size={14} aria-hidden="true" />
          إخفاء التعليق
        </Button>
      ) : comment.status === "hidden" ? (
        <Button
          variant="success"
          size="md"
          disabled={
            pending.length !== 0 || actions.scope === null || readFailed
          }
          onClick={(event) => {
            setVisibility("visible", event.currentTarget);
          }}
        >
          <Eye size={14} aria-hidden="true" />
          استعادة التعليق
        </Button>
      ) : null}
      {needsReview || feedback ? (
        <p id={resultId} role="status" ref={hideStatus} tabIndex={-1}>
          {needsReview ? staleCommunityAction : feedback?.message}
        </p>
      ) : null}
    </>
  );
}
