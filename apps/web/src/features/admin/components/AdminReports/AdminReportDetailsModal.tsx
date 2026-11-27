"use client";

import { createInterruptedDraftState } from "@/features/community/hooks/community.access";
import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from "react";
import { ShieldAlert, X } from "lucide-react";
import {
  MODERATION_MAX_REVIEWED_REPORTS,
  reportOutcomeSchema,
  type AdminReportContext,
  type CommunityReceipt,
} from "@fury/contracts";

import { CommunityRecovery } from "@/features/community/components/CommunityDiscussion";
import {
  useModerationActions,
  useModerationDetail,
  useModerationDraft,
  useModerationQueue,
} from "@/features/community/hooks/moderation.hooks";
import { CommunityError } from "@/features/community/model/community.errors";
import {
  closedCommunityAction,
  communityFeedback,
  communityReceiptFeedback,
  invalidReviewedSelection,
  staleCommunityAction,
  type CommunityFeedback,
} from "@/features/community/model/community.feedback";
import {
  buildReportResolution,
  type ReviewedSelection,
} from "@/features/community/model/moderation-decision";
import { cn } from "@/lib/utils";
import { useAdminDialogFocus } from "../../hooks/use-admin-dialog-focus";
import {
  ADMIN_COMMENT_STATUS_LABELS,
  ADMIN_REPORT_REASON_LABELS,
  ADMIN_REPORT_RESOLUTION_LABELS,
  ADMIN_REPORT_STATUS_LABELS,
  presentAdminReportDetail,
  type AdminReportResolution,
} from "../../types/admin.types";
import { AdminPagination } from "../AdminPagination/AdminPagination";
import styles from "./AdminReports.module.css";

const isOpen = (report: AdminReportContext["report"]) =>
  report.status === "open" || report.status === "under_review";

export function AdminReportDetailsModal({
  reportId,
  onClose,
  fallbackFocus,
  recovery,
}: {
  reportId: string;
  fallbackFocus: RefObject<HTMLInputElement | null>;
  recovery: React.ComponentProps<typeof CommunityRecovery>["actions"];
  onClose: () => void;
}) {
  const heading = useId();
  const detail = useModerationDetail({ kind: "report", id: reportId });
  const { dialogRef, onDialogKeyDown } = useAdminDialogFocus({
    isOpen: true,
    onClose,
    fallbackFocus,
  });
  const document =
    detail.data?.kind === "report" ? detail.data.detail : undefined;
  const actions = useModerationActions({ kind: "report", id: reportId });
  const ownedIds = new Set(actions.pending.map(({ commandId }) => commandId));
  const otherAttempts = recovery.pending.filter(
    ({ commandId }) => document === undefined || !ownedIds.has(commandId),
  );
  const blockedResolution = otherAttempts.some(
    ({ operation }) => operation === "resolveReports",
  );
  const [recoveryFeedback, setRecoveryFeedback] = useState("");
  const recoveryStatus = useRef<HTMLParagraphElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const showRecovery = otherAttempts.length > 0 || recoveryFeedback !== "";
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
            <ShieldAlert size={18} aria-hidden="true" /> تفاصيل البلاغ
          </h2>
          <button
            type="button"
            ref={closeButton}
            className={styles["modalCloseBtn"]}
            onClick={onClose}
            aria-label="إغلاق النافذة"
          >
            <X size={18} />
          </button>
        </header>
        {document !== undefined && detail.isError ? (
          <p role="status">
            {communityFeedback(detail.error, "getAdminReport").message}{" "}
            <button
              type="button"
              onClick={() => {
                void detail.refetch();
              }}
            >
              إعادة المحاولة
            </button>
          </p>
        ) : null}
        {document === undefined ? (
          <div className={styles["modalBody"]}>
            <p role="status">
              {detail.isError
                ? communityFeedback(detail.error, "getAdminReport").message
                : detail.isFetching
                  ? "جارٍ تحميل تفاصيل البلاغ…"
                  : "تعذّر عرض تفاصيل البلاغ بهذا الحساب."}
            </p>
            {detail.isError ? (
              <button
                type="button"
                onClick={() => {
                  void detail.refetch();
                }}
              >
                إعادة المحاولة
              </button>
            ) : null}
          </div>
        ) : (
          <ReportDetailBody
            primary={document}
            readFailed={detail.isError}
            actions={actions}
            blockedResolution={blockedResolution}
            closeButton={closeButton}
          />
        )}
        <section
          className={showRecovery ? styles["modalBody"] : undefined}
          aria-label="إجراء سابق لهذا التعليق"
          hidden={!showRecovery}
        >
          <p>إجراء سابق لهذا التعليق</p>
          <CommunityRecovery
            actions={{ ...recovery, pending: otherAttempts }}
            focusAfterRecovery={recoveryStatus}
            onReceipt={(receipt) => {
              setRecoveryFeedback(communityReceiptFeedback(receipt));
            }}
            onFailure={(failure) => {
              setRecoveryFeedback(
                communityFeedback(failure, "getReceipt").message,
              );
            }}
          />
          {recoveryFeedback === "" ? null : (
            <p role="status" ref={recoveryStatus} tabIndex={-1}>
              {recoveryFeedback}
            </p>
          )}
        </section>
        <footer className={styles["modalFooter"]}>
          <button
            type="button"
            className={styles["cancelBtn"]}
            onClick={onClose}
          >
            إغلاق
          </button>
        </footer>
      </div>
    </div>
  );
}

function ReportEvidence({ entry }: { entry: AdminReportContext }) {
  const { report, comment } = entry;
  const preview = presentAdminReportDetail(entry);
  return (
    <>
      <div>
        <strong>{preview.reporterName}</strong> •{" "}
        <time dateTime={report.createdAt}>{preview.createdAt}</time>
        <div>
          {preview.workTitle} •{" "}
          {preview.chapterNumber === undefined
            ? "العمل"
            : `الفصل ${String(preview.chapterNumber)}`}{" "}
          • {preview.reportedUserName}
        </div>
        <span className={styles["statusBadge"]}>
          {ADMIN_REPORT_STATUS_LABELS[report.status]}
        </span>
      </div>
      <div>
        <strong>سبب البلاغ: </strong>
        {ADMIN_REPORT_REASON_LABELS[report.reason]}
      </div>
      {report.description === null ? null : <p>{report.description}</p>}
      <div>
        <strong>
          نص التعليق وقت البلاغ — النسخة {report.reportedCommentVersion}
        </strong>
        <p className={styles["previewCard"]}>{report.reportedBody}</p>
      </div>
      <div>
        <strong>نص التعليق الحالي — النسخة {comment.version}</strong> •{" "}
        {ADMIN_COMMENT_STATUS_LABELS[comment.visibility]}
        <p className={styles["previewCard"]}>{comment.body}</p>
      </div>
      {report.outcome === null ? null : (
        <div>
          <strong>{ADMIN_REPORT_RESOLUTION_LABELS[report.outcome]}</strong>
          {report.resolutionNote === null ? null : (
            <p>ملاحظات الإشراف: {report.resolutionNote}</p>
          )}
          <p>
            تاريخ الإجراء: {preview.resolvedAt} • {preview.resolvedBy}
          </p>
        </div>
      )}
    </>
  );
}

const useInterruptedReportDecision = createInterruptedDraftState<{
  resolution: AdminReportResolution;
  group: boolean;
  selection: ReviewedSelection | null;
  selectionOverflow: boolean;
  reviewedPrimary: { reportVersion: number; commentVersion: number };
}>();

function ReportDetailBody({
  primary,
  readFailed,
  actions,
  blockedResolution,
  closeButton,
}: {
  primary: AdminReportContext;
  readFailed: boolean;
  actions: ReturnType<typeof useModerationActions>;
  blockedResolution: boolean;
  closeButton: RefObject<HTMLButtonElement | null>;
}) {
  const { report, comment } = primary;
  const context = { kind: "report", id: report.id } as const;
  const note = useModerationDraft(context, "report-decision");
  const [decision, setDecision] = useInterruptedReportDecision(
    "admin",
    `decision:${report.id}`,
    () => ({
      resolution: "comment_hidden",
      group: false,
      selection: null,
      selectionOverflow: false,
      reviewedPrimary: {
        reportVersion: report.version,
        commentVersion: comment.version,
      },
    }),
    `detail:report:${report.id}`,
  );
  const { resolution, group, selection, selectionOverflow, reviewedPrimary } =
    decision;
  const updateDecision = (change: Partial<typeof decision>) => {
    setDecision((current) => ({ ...current, ...change }));
  };
  const [inspectedId, setInspectedId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [feedback, setFeedback] = useState<
    (CommunityFeedback & { confirmed?: boolean }) | null
  >(null);
  const outcomeStatus = useRef<HTMLParagraphElement>(null);
  const focusOutcome = useRef(false);
  useLayoutEffect(() => {
    if (focusOutcome.current && document.activeElement === closeButton.current)
      outcomeStatus.current?.focus();
    focusOutcome.current = false;
  }, [closeButton, feedback]);
  const id = useId();
  const noteRef = useRef<HTMLTextAreaElement>(null);
  const reviewedRef = useRef<HTMLFieldSetElement>(null);
  const inspection = useModerationDetail(
    inspectedId === null || inspectedId === report.id
      ? null
      : { kind: "report", id: inspectedId },
  );
  const inspected =
    inspectedId === report.id
      ? primary
      : inspection.data?.kind === "report" && !inspection.isError
        ? inspection.data.detail
        : undefined;
  const related = useModerationQueue({
    kind: "reports",
    filter: { page, commentId: report.commentId },
  });
  const relatedPage =
    related.data?.kind === "reports" ? related.data.page : undefined;
  const pending = actions.pending.filter(
    (entry) =>
      entry.operation !== "setVisibility" &&
      (entry.reportId === report.id || entry.commentId === comment.id),
  );
  const busy = pending.length !== 0 || actions.scope === null || readFailed;
  const pendingResolution = pending.find(
    ({ operation }) => operation === "resolveReports",
  );
  const outcomeLocked = blockedResolution || pendingResolution !== undefined;
  const canShowDecision =
    pendingResolution === undefined ||
    pendingResolution.resolutionOutcome !== undefined;
  const members = selection?.reports ?? [];
  const reportChanged = reviewedPrimary.reportVersion !== report.version;
  const commentChanged = reviewedPrimary.commentVersion !== comment.version;
  const needsPrimaryReview = reportChanged || commentChanged;
  const currentGroupCommentVersion = Math.max(
    comment.version,
    inspected?.comment.id === comment.id ? inspected.comment.version : 0,
  );
  const needsGroupReview =
    resolution === "comment_hidden" &&
    selection !== null &&
    selection.commentVersion < currentGroupCommentVersion;
  const resolutionNeedsReview = group ? needsGroupReview : needsPrimaryReview;
  const applicable =
    inspected?.comment.id === comment.id && isOpen(inspected.report);
  const complete = (receipt: CommunityReceipt) => {
    setFeedback({
      message: communityReceiptFeedback(receipt),
      confirmed: receipt.state === "committed",
    });
    if (
      receipt.state === "committed" &&
      receipt.ack.operation !== "startReview"
    ) {
      note.setValue("");
      updateDecision({
        group: false,
        selection: null,
        selectionOverflow: false,
      });
      setInspectedId(null);
    }
  };
  const reject = (
    failure: unknown,
    operation:
      "startReview" | "dismissReport" | "resolveReports" | "getReceipt",
    focusField = true,
  ) => {
    const correction = communityFeedback(failure, operation, {
      note: note.value,
      reviewed: members,
    });
    setFeedback(correction);
    if (focusField && correction.field === "body.note")
      noteRef.current?.focus();
    if (focusField && correction.field === "body.reviewed")
      reviewedRef.current?.focus();
    if (
      failure instanceof CommunityError &&
      failure.code === "COMMUNITY_STALE" &&
      failure.operation === "resolveReports"
    ) {
      updateDecision({ selection: null, selectionOverflow: false });
      setInspectedId(null);
    }
  };
  const submitDecision = (
    source: HTMLButtonElement,
    operation: "startReview" | "dismissReport" | "resolveReports",
    execute: () => Promise<CommunityReceipt>,
  ) => {
    const retainedFocus = document.activeElement === source;
    if (retainedFocus) closeButton.current?.focus();
    const ownsFocus = () =>
      retainedFocus && document.activeElement === closeButton.current;
    void execute().then(
      (receipt) => {
        focusOutcome.current = ownsFocus();
        complete(receipt);
      },
      (failure: unknown) => {
        focusOutcome.current = ownsFocus();
        reject(failure, operation, !retainedFocus || ownsFocus());
      },
    );
  };
  const removeReviewed = (reportId: string) => {
    if (selection === null || busy) return;
    const reports = members.filter((member) => member.reportId !== reportId);
    updateDecision({
      selection: reports.length === 0 ? null : { ...selection, reports },
      selectionOverflow: false,
    });
    setFeedback(null);
  };
  const toggleInspected = () => {
    if (!applicable || busy) return;
    const member = inspected.report;
    if (members.some(({ reportId }) => reportId === member.id)) {
      removeReviewed(member.id);
      return;
    }
    if (members.length >= MODERATION_MAX_REVIEWED_REPORTS) {
      updateDecision({ selectionOverflow: true });
      setFeedback({
        field: "body.reviewed",
        message: invalidReviewedSelection,
      });
      reviewedRef.current?.focus();
      return;
    }
    updateDecision({
      selection: {
        reports: [...members, { reportId: member.id, version: member.version }],
        commentVersion: selection?.commentVersion ?? inspected.comment.version,
      },
    });
    setFeedback(null);
  };
  const executeResolution = (source: HTMLButtonElement) => {
    if (
      busy ||
      blockedResolution ||
      resolutionNeedsReview ||
      (!group && !isOpen(report)) ||
      (resolution === "comment_hidden" &&
        comment.visibility === "author_deleted")
    )
      return;
    const body = buildReportResolution({
      primary: {
        report: { reportId: report.id, version: reviewedPrimary.reportVersion },
        commentVersion: reviewedPrimary.commentVersion,
      },
      group: group ? { selection, overflow: selectionOverflow } : null,
      outcome: resolution,
      note: note.value,
    });
    if (body === null) {
      setFeedback({
        field: "body.reviewed",
        message: invalidReviewedSelection,
      });
      reviewedRef.current?.focus();
      return;
    }
    submitDecision(source, "resolveReports", () =>
      actions.resolveReports(comment.id, body),
    );
  };
  return (
    <div className={styles["modalBody"]}>
      <ReportEvidence entry={primary} />
      {canShowDecision && (isOpen(report) || group) ? (
        <section aria-label="اتخاذ إجراء إشرافي">
          <label className={styles["fieldLabel"]} htmlFor={`${id}-outcome`}>
            نوع الإجراء:
          </label>
          <select
            id={`${id}-outcome`}
            className={styles["fieldInput"]}
            value={pendingResolution?.resolutionOutcome ?? resolution}
            disabled={outcomeLocked}
            aria-invalid={feedback?.field === "body.outcome"}
            aria-describedby={
              feedback?.field === "body.outcome" ? id : undefined
            }
            onChange={(event) => {
              if (outcomeLocked) return;
              const outcome = reportOutcomeSchema.safeParse(event.target.value);
              if (outcome.success) updateDecision({ resolution: outcome.data });
              else
                setFeedback({
                  field: "body.outcome",
                  message: "اختر نتيجة من النتائج المتاحة.",
                });
            }}
          >
            {reportOutcomeSchema.options.map((outcome) => (
              <option key={outcome} value={outcome}>
                {ADMIN_REPORT_RESOLUTION_LABELS[outcome]}
              </option>
            ))}
          </select>
          <label className={styles["fieldLabel"]} htmlFor={`${id}-note`}>
            ملاحظات المشرف (سجل داخلي):
          </label>
          <textarea
            ref={noteRef}
            id={`${id}-note`}
            className={styles["textareaInput"]}
            placeholder="سبب اتخاذ هذا الإجراء..."
            value={note.value}
            readOnly={pending.length !== 0}
            aria-invalid={feedback?.field === "body.note"}
            aria-describedby={feedback?.field === "body.note" ? id : undefined}
            onChange={(event) => {
              note.setValue(event.target.value);
            }}
          />
          <label>
            <input
              type="checkbox"
              checked={group}
              disabled={busy}
              onChange={(event) => {
                updateDecision({
                  group: event.target.checked,
                  selection: null,
                  selectionOverflow: false,
                });
                setInspectedId(null);
                setFeedback(null);
              }}
            />{" "}
            معالجة بلاغات راجعتها
          </label>
          {group ? (
            <fieldset
              ref={reviewedRef}
              tabIndex={-1}
              aria-invalid={feedback?.field === "body.reviewed"}
              aria-describedby={
                feedback?.field === "body.reviewed" ? id : undefined
              }
            >
              <legend>
                البلاغات المحددة للمراجعة ({members.length.toLocaleString("ar")}
                )
              </legend>
              <p>افحص تفاصيل كل بلاغ ثم أضفه إلى القرار.</p>
              {members.length === 0 ? null : (
                <ul>
                  {members.map((member) => (
                    <li key={member.reportId}>
                      <bdi>{member.reportId}</bdi> • النسخة {member.version}
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          removeReviewed(member.reportId);
                        }}
                      >
                        إزالة من القرار
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {relatedPage ? (
                <>
                  {relatedPage.items.length === 0 ? (
                    <p>لا توجد بلاغات مرتبطة في هذه الصفحة.</p>
                  ) : (
                    <ul>
                      {relatedPage.items.map((relatedReport) => (
                        <li key={relatedReport.id}>
                          {relatedReport.reporter.name} •{" "}
                          {ADMIN_REPORT_STATUS_LABELS[relatedReport.status]} •{" "}
                          <bdi>{relatedReport.id}</bdi>
                          <button
                            type="button"
                            className={styles["actionBtn"]}
                            aria-pressed={inspectedId === relatedReport.id}
                            aria-label={`فحص بلاغ ${relatedReport.reporter.name} ${relatedReport.id}`}
                            onClick={() => {
                              setInspectedId(relatedReport.id);
                            }}
                          >
                            فحص بلاغ {relatedReport.reporter.name}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  <AdminPagination
                    currentPage={page}
                    totalPages={relatedPage.pagination.totalPages}
                    totalItems={relatedPage.pagination.total}
                    itemsPerPage={relatedPage.pagination.limit}
                    onPageChange={setPage}
                    itemName="بلاغ"
                  />
                </>
              ) : (
                <p role="status">
                  {related.isError
                    ? communityFeedback(related.error, "listAdminReports")
                        .message
                    : "جارٍ تحميل البلاغات المرتبطة…"}
                </p>
              )}
              {related.isError ? (
                <button
                  type="button"
                  onClick={() => {
                    void related.refetch();
                  }}
                >
                  إعادة المحاولة
                </button>
              ) : null}
              {inspectedId === null ? null : (
                <section aria-label="البلاغ قيد الفحص">
                  {inspected === undefined ? (
                    <p role="status">
                      {inspection.isError
                        ? communityFeedback(inspection.error, "getAdminReport")
                            .message
                        : "جارٍ تحميل تفاصيل البلاغ…"}
                    </p>
                  ) : (
                    <>
                      {inspectedId === report.id ? (
                        <p>البلاغ الأساسي قيد الفحص.</p>
                      ) : (
                        <ReportEvidence entry={inspected} />
                      )}
                      <button
                        type="button"
                        className={styles["actionBtn"]}
                        disabled={!applicable || busy}
                        onClick={toggleInspected}
                      >
                        {members.some(
                          ({ reportId }) => reportId === inspectedId,
                        )
                          ? "إزالة البلاغ من القرار"
                          : "إضافة البلاغ إلى القرار"}
                      </button>
                    </>
                  )}
                  {inspection.isError ? (
                    <button
                      type="button"
                      onClick={() => {
                        void inspection.refetch();
                      }}
                    >
                      إعادة المحاولة
                    </button>
                  ) : null}
                </section>
              )}
            </fieldset>
          ) : null}
          <div className={styles["modalFooter"]}>
            {resolutionNeedsReview ||
            (group && needsPrimaryReview && isOpen(report)) ? (
              <button
                type="button"
                className={styles["actionBtn"]}
                disabled={busy}
                onClick={() => {
                  updateDecision({
                    reviewedPrimary: {
                      reportVersion: report.version,
                      commentVersion: comment.version,
                    },
                    selection: needsGroupReview
                      ? {
                          ...selection,
                          commentVersion: currentGroupCommentVersion,
                        }
                      : selection,
                  });
                  if (!selectionOverflow) setFeedback(null);
                }}
              >
                راجعت أحدث نسخة
              </button>
            ) : null}
            {report.status === "open" ? (
              <button
                type="button"
                className={styles["cancelBtn"]}
                disabled={busy || needsPrimaryReview}
                onClick={(event) => {
                  if (busy || needsPrimaryReview || report.status !== "open")
                    return;
                  submitDecision(event.currentTarget, "startReview", () =>
                    actions.startReview(report.id, {
                      expectedVersion: reviewedPrimary.reportVersion,
                    }),
                  );
                }}
              >
                نقل إلى قيد المراجعة
              </button>
            ) : null}
            {isOpen(report) ? (
              <button
                type="button"
                className={cn(styles["actionBtn"], styles["actionBtnDismiss"])}
                disabled={busy || needsPrimaryReview}
                onClick={(event) => {
                  if (busy || needsPrimaryReview || !isOpen(report)) return;
                  submitDecision(event.currentTarget, "dismissReport", () =>
                    actions.dismissReport(report.id, {
                      expectedVersion: reviewedPrimary.reportVersion,
                      note: note.value,
                    }),
                  );
                }}
              >
                رفض البلاغ
              </button>
            ) : null}
            <button
              type="button"
              className={styles["confirmBtn"]}
              disabled={
                busy ||
                blockedResolution ||
                resolutionNeedsReview ||
                (resolution === "comment_hidden" &&
                  comment.visibility === "author_deleted")
              }
              onClick={(event) => {
                executeResolution(event.currentTarget);
              }}
            >
              {group
                ? `تأكيد معالجة ${members.length.toLocaleString("ar")} بلاغات محددة`
                : "تنفيذ المعالجة"}
            </button>
          </div>
        </section>
      ) : null}
      {resolutionNeedsReview || feedback?.message ? (
        <p role="status" id={id} ref={outcomeStatus} tabIndex={-1}>
          {feedback?.confirmed === true || selectionOverflow
            ? feedback?.message
            : resolutionNeedsReview
              ? feedback?.message === closedCommunityAction
                ? `${closedCommunityAction} ${staleCommunityAction}`
                : staleCommunityAction
              : feedback?.message}
        </p>
      ) : null}
      <CommunityRecovery
        actions={{ ...actions, pending }}
        focusAfterRecovery={outcomeStatus}
        onReceipt={complete}
        onFailure={(failure) => {
          reject(failure, "getReceipt");
        }}
      />
    </div>
  );
}
