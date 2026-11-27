"use client";

import React, { useId, useRef, useState } from "react";
import {
  createInterruptedDraftState,
  discardInterruptedDrafts,
} from "@/features/community/hooks/community.access";
import { useQueryClient } from "@tanstack/react-query";
import {
  commentReportStatusSchema,
  discussionCommentParamsSchema,
  reportReasonSchema,
} from "@fury/contracts";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  EyeOff,
  Search,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { CommunityRecovery } from "@/features/community/components/CommunityDiscussion";
import {
  useModerationActions,
  useModerationQueue,
} from "@/features/community/hooks/moderation.hooks";
import {
  communityFeedback,
  communityReceiptFeedback,
  moderationFilterFeedback,
} from "@/features/community/model/community.feedback";
import { presentAdminReport } from "../../types/admin.types";
import {
  ADMIN_REPORT_REASON_LABELS,
  ADMIN_REPORT_STATUS_LABELS,
} from "../../types/admin.types";
import { AdminPageHeader } from "../AdminPageHeader/AdminPageHeader";
import { AdminPagination } from "../AdminPagination/AdminPagination";
import { AdminReportDetailsModal } from "./AdminReportDetailsModal";
import styles from "./AdminReports.module.css";

const ITEMS_PER_PAGE = 8;

const useInterruptedReport = createInterruptedDraftState<{
  id: string;
  commentId: string;
  scope: string;
} | null>();

const initialQueueFilters = {
  searchQuery: "",
  statusFilter: "all",
  reasonFilter: "all",
  currentPage: 1,
};
const useInterruptedQueueFilters =
  createInterruptedDraftState<typeof initialQueueFilters>();

export function AdminReports() {
  const actions = useModerationActions();
  const commentId = useSearchParams().get("commentId");
  return (
    <AdminReportsQueue
      key={JSON.stringify([actions.scope, commentId])}
      actions={actions}
      paramCommentId={commentId}
    />
  );
}

function AdminReportsQueue({
  actions,
  paramCommentId,
}: {
  actions: ReturnType<typeof useModerationActions>;
  paramCommentId: string | null;
}) {
  const client = useQueryClient();
  const search = useRef<HTMLInputElement>(null);
  const recoveryStatus = useRef<HTMLParagraphElement>(null);
  const filterStatusId = useId();
  const [filters, setFilters] = useInterruptedQueueFilters(
    "admin",
    `reports-filters:${paramCommentId ?? ""}`,
    () => initialQueueFilters,
  );
  const { searchQuery, statusFilter, reasonFilter, currentPage } = filters;
  const updateFilters = (change: Partial<typeof initialQueueFilters>) => {
    setFilters((current) => ({ ...current, ...change }));
  };
  const setCurrentPage = (currentPage: number) => {
    updateFilters({ currentPage });
  };
  const [selection, setSelection] = useInterruptedReport(
    "admin",
    `reports:${paramCommentId ?? ""}`,
    () => null,
  );
  const [feedback, setFeedback] = useState<{
    scope: string | null;
    message: string;
  } | null>(null);
  const selectedReport = selection?.scope === actions.scope ? selection : null;
  const reportAttempts = actions.pending.filter(
    (entry) => entry.operation !== "setVisibility",
  );
  const dialogAttempts =
    selectedReport === null
      ? []
      : reportAttempts.filter(
          (entry) =>
            entry.reportId === selectedReport.id ||
            entry.commentId === selectedReport.commentId,
        );
  const status = commentReportStatusSchema.safeParse(statusFilter);
  const reason = reportReasonSchema.safeParse(reasonFilter);
  const queue = useModerationQueue({
    kind: "reports",
    filter: {
      page: currentPage,
      ...(paramCommentId === null ? {} : { commentId: paramCommentId }),
      ...(searchQuery.trim() ? { q: searchQuery } : {}),
      ...(status.success ? { status: status.data } : {}),
      ...(reason.success ? { reason: reason.data } : {}),
    },
  });
  const filterError = moderationFilterFeedback(queue.error);
  const validCommentContext = discussionCommentParamsSchema.safeParse({
    commentId: paramCommentId,
  }).success;
  const list = queue.data?.kind === "reports" ? queue.data.page : undefined;
  const lastPage = Math.max(1, list?.pagination.totalPages ?? 1);
  const outOfRange = list !== undefined && currentPage > lastPage;
  if (outOfRange && !queue.isFetching) setCurrentPage(lastPage);
  const paginatedReports = list?.items.map(presentAdminReport) ?? [];
  const metrics = list?.totals;
  const totalPages = list?.pagination.totalPages ?? 0;
  const handleResetFilters = () => {
    setFilters(initialQueueFilters);
  };
  const hasLocalFilters =
    searchQuery.trim() !== "" ||
    statusFilter !== "all" ||
    reasonFilter !== "all";
  const hasActiveFilters = paramCommentId !== null || hasLocalFilters;
  const updateFeedback = (message: string) => {
    setFeedback({ scope: actions.scope, message });
  };
  return (
    <div className={styles["container"]}>
      <AdminPageHeader
        breadcrumbs={[
          { label: "لوحة الإدارة", href: "/admin/dashboard" },
          { label: "البلاغات" },
        ]}
        title="إدارة البلاغات والمخالفات"
        description="استعراض بلاغات القراء حول المحتوى المخالف أو حرق الأحداث، وفحص التعليقات واتخاذ الإجراءات الإشرافية المناسبة."
      />

      {/* Metrics Grid */}
      <div className={styles["metricsGrid"]}>
        <div className={styles["metricCard"]}>
          <div
            className={cn(
              styles["metricIconWrap"],
              styles["metricIconWrapPending"],
            )}
          >
            <ShieldAlert size={20} />
          </div>
          <div className={styles["metricInfo"]}>
            <span className={styles["metricLabel"]}>قيد الانتظار (مفتوح)</span>
            <span className={styles["metricValue"]}>
              {metrics?.open.toLocaleString("ar-EG") ?? "—"}
            </span>
          </div>
        </div>

        <div className={styles["metricCard"]}>
          <div
            className={cn(
              styles["metricIconWrap"],
              styles["metricIconWrapReview"],
            )}
          >
            <Clock size={20} />
          </div>
          <div className={styles["metricInfo"]}>
            <span className={styles["metricLabel"]}>قيد المراجعة</span>
            <span className={styles["metricValue"]}>
              {metrics?.underReview.toLocaleString("ar-EG") ?? "—"}
            </span>
          </div>
        </div>

        <div className={styles["metricCard"]}>
          <div
            className={cn(
              styles["metricIconWrap"],
              styles["metricIconWrapResolved"],
            )}
          >
            <CheckCircle2 size={20} />
          </div>
          <div className={styles["metricInfo"]}>
            <span className={styles["metricLabel"]}>تمت المعالجة</span>
            <span className={styles["metricValue"]}>
              {metrics?.resolved.toLocaleString("ar-EG") ?? "—"}
            </span>
          </div>
        </div>

        <div className={styles["metricCard"]}>
          <div
            className={cn(
              styles["metricIconWrap"],
              styles["metricIconWrapDismissed"],
            )}
          >
            <XCircle size={20} />
          </div>
          <div className={styles["metricInfo"]}>
            <span className={styles["metricLabel"]}>تم الرفض</span>
            <span className={styles["metricValue"]}>
              {metrics?.dismissed.toLocaleString("ar-EG") ?? "—"}
            </span>
          </div>
        </div>
      </div>

      {/* Filter by Target Notice (if coming from Comments page) */}
      {paramCommentId !== null && (
        <div
          style={{
            background: "rgba(255, 71, 71, 0.1)",
            border: "1px solid rgba(255, 71, 71, 0.3)",
            padding: "0.875rem 1.25rem",
            borderRadius: "0.75rem",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <AlertTriangle size={16} color="var(--primary)" />
            <span style={{ fontSize: "0.875rem", color: "#ffffff" }}>
              {validCommentContext ? (
                <>
                  يتم الآن عرض البلاغات الخاصة بالتعليق:{" "}
                  <strong>#{paramCommentId}</strong>
                </>
              ) : null}
            </span>
          </div>
          <Link
            href="/admin/reports"
            onNavigate={(event) => {
              event.preventDefault();
              window.history.pushState(null, "", "/admin/reports");
            }}
            style={{
              fontSize: "0.8125rem",
              color: "var(--primary)",
              textDecoration: "none",
              fontWeight: 700,
            }}
          >
            عرض جميع البلاغات
          </Link>
        </div>
      )}

      {/* Controls Card */}
      <div className={styles["controlsCard"]}>
        <div className={styles["searchField"]}>
          <Search className={styles["searchIcon"]} />
          <input
            type="text"
            className={styles["searchInput"]}
            placeholder="بحث بالمبلغ، الكاتب، العمل، أو تفاصيل البلاغ..."
            ref={search}
            aria-invalid={filterError?.field === "body.q"}
            aria-describedby={
              filterError?.field === "body.q" ? filterStatusId : undefined
            }
            value={searchQuery}
            disabled={actions.scope === null}
            maxLength={100}
            onChange={(e) => {
              updateFilters({ searchQuery: e.target.value, currentPage: 1 });
            }}
            aria-label="بحث في البلاغات"
          />
        </div>

        <div className={styles["filtersRow"]}>
          <select
            className={styles["filterSelect"]}
            value={statusFilter}
            aria-invalid={filterError?.field === "body.status"}
            aria-describedby={
              filterError?.field === "body.status" ? filterStatusId : undefined
            }
            disabled={actions.scope === null}
            onChange={(e) => {
              updateFilters({ statusFilter: e.target.value, currentPage: 1 });
            }}
            aria-label="تصفية حسب الحالة"
          >
            <option value="all">جميع الحالات</option>
            <option value="open">قيد الانتظار (مفتوح)</option>
            <option value="under_review">قيد المراجعة</option>
            <option value="resolved">تمت المعالجة</option>
            <option value="dismissed">تم الرفض</option>
          </select>

          <select
            className={styles["filterSelect"]}
            value={reasonFilter}
            aria-invalid={filterError?.field === "body.reason"}
            aria-describedby={
              filterError?.field === "body.reason" ? filterStatusId : undefined
            }
            disabled={actions.scope === null}
            onChange={(e) => {
              updateFilters({ reasonFilter: e.target.value, currentPage: 1 });
            }}
            aria-label="تصفية حسب السبب"
          >
            <option value="all">جميع الأسباب</option>
            <option value="spoiler">حرق أحداث</option>
            <option value="abuse">إساءة أو تنمر</option>
            <option value="spam">إعلانات مضللة أو سبام</option>
            <option value="inappropriate">محتوى غير لائق</option>
            <option value="other">أسباب أخرى</option>
          </select>

          {hasLocalFilters && (
            <button
              type="button"
              className={styles["resetBtn"]}
              onClick={handleResetFilters}
            >
              إعادة الضبط
            </button>
          )}
        </div>
      </div>

      {feedback !== null && feedback.scope === actions.scope ? (
        <p role="status" ref={recoveryStatus} tabIndex={-1}>
          {feedback.message}
        </p>
      ) : null}
      <CommunityRecovery
        focusAfterRecovery={recoveryStatus}
        fallbackRecoveryFocus={search}
        actions={{
          ...actions,
          pending: reportAttempts.filter(
            (entry) => !dialogAttempts.includes(entry),
          ),
        }}
        onReceipt={(receipt) => {
          updateFeedback(communityReceiptFeedback(receipt));
        }}
        onFailure={(failure) => {
          updateFeedback(communityFeedback(failure, "getReceipt").message);
        }}
      />
      {/* Table Card */}
      <div className={styles["tableCard"]}>
        {list === undefined || outOfRange ? (
          <div className={styles["emptyState"]}>
            <p role="status" id={filterStatusId}>
              {queue.isError
                ? communityFeedback(queue.error, "listAdminReports").message
                : actions.scope === null
                  ? "تعذّر عرض البلاغات بهذا الحساب."
                  : "جارٍ تحميل البلاغات…"}
            </p>
            {filterError === undefined &&
            queue.canRefetch &&
            (queue.isError || actions.scope === null) ? (
              <button
                type="button"
                onClick={() => {
                  void queue.refetch();
                }}
              >
                إعادة المحاولة
              </button>
            ) : null}
          </div>
        ) : list.pagination.total === 0 ? (
          <div className={styles["emptyState"]}>
            <ShieldAlert className={styles["emptyIcon"]} />
            <div className={styles["emptyTitle"]}>
              {hasActiveFilters
                ? "لا توجد بلاغات تطابق البحث"
                : "لا توجد بلاغات في هذه القائمة بعد."}
            </div>
            <div className={styles["emptySubtitle"]}>
              لم نتمكن من إيجاد بلاغات تطابق المعايير المحددة.
            </div>
            {currentPage > 1 ? (
              <button
                type="button"
                onClick={() => {
                  setCurrentPage(1);
                }}
              >
                العودة إلى الصفحة الأولى
              </button>
            ) : null}
            {hasLocalFilters && (
              <button
                type="button"
                className={styles["actionBtn"]}
                onClick={handleResetFilters}
              >
                مسح التصفية
              </button>
            )}
          </div>
        ) : (
          <>
            <div className={styles["tableWrapper"]}>
              <table className={styles["table"]}>
                <thead className={styles["thead"]}>
                  <tr>
                    <th className={styles["th"]}>مقدم البلاغ</th>
                    <th className={styles["th"]}>الهدف المبلغ عنه</th>
                    <th className={styles["th"]}>سبب البلاغ</th>
                    <th className={styles["th"]}>تفاصيل الشكوى</th>
                    <th className={styles["th"]}>الحالة</th>
                    <th className={styles["th"]}>التاريخ</th>
                    <th className={styles["th"]}>الإجراءات</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedReports.map((report) => {
                    const isOpen = report.status === "open";

                    return (
                      <tr key={report.id} className={styles["tr"]}>
                        {/* Reporter */}
                        <td className={styles["td"]}>
                          <div className={styles["reporterCell"]}>
                            <span className={styles["reporterName"]}>
                              {report.reporterName}
                            </span>
                            <span className={styles["reporterType"]}>
                              عضو مسجل
                            </span>
                          </div>
                        </td>

                        {/* Target */}
                        <td className={styles["td"]}>
                          <div className={styles["targetCell"]}>
                            <span className={styles["targetTitle"]}>
                              {report.workTitle}
                            </span>
                            <div className={styles["targetMeta"]}>
                              <span>
                                {report.chapterNumber === undefined
                                  ? "العمل"
                                  : `الفصل ${String(report.chapterNumber)}`}
                              </span>
                              <span>•</span>
                              <span>الكاتب: {report.reportedUserName}</span>
                            </div>
                          </div>
                        </td>

                        {/* Reason */}
                        <td className={styles["td"]}>
                          <span
                            className={cn(
                              styles["reasonBadge"],
                              report.reason === "spoiler" &&
                                styles["reasonSpoiler"],
                              report.reason === "abuse" &&
                                styles["reasonAbuse"],
                              report.reason === "spam" && styles["reasonSpam"],
                              report.reason === "inappropriate" &&
                                styles["reasonInappropriate"],
                              report.reason === "other" &&
                                styles["reasonOther"],
                            )}
                          >
                            {ADMIN_REPORT_REASON_LABELS[report.reason]}
                          </span>
                        </td>

                        {/* Details */}
                        <td className={styles["td"]}>
                          <div className={styles["detailsCell"]}>
                            {report.description || report.commentSnippet || "—"}
                          </div>
                        </td>

                        {/* Status */}
                        <td className={styles["td"]}>
                          <span
                            className={cn(
                              styles["statusBadge"],
                              report.status === "open" &&
                                styles["statusPending"],
                              report.status === "under_review" &&
                                styles["statusInReview"],
                              report.status === "resolved" &&
                                styles["statusResolved"],
                              report.status === "dismissed" &&
                                styles["statusDismissed"],
                            )}
                          >
                            {ADMIN_REPORT_STATUS_LABELS[report.status]}
                          </span>
                        </td>

                        {/* Date */}
                        <td className={styles["td"]}>
                          <span
                            style={{
                              fontSize: "0.8125rem",
                              color: "rgba(255, 255, 255, 0.5)",
                            }}
                          >
                            {report.createdAt}
                          </span>
                        </td>

                        {/* Actions */}
                        <td className={styles["td"]}>
                          <div className={styles["actionsCell"]}>
                            <button
                              type="button"
                              className={styles["actionBtn"]}
                              onClick={() => {
                                if (actions.scope !== null)
                                  setSelection({
                                    id: report.id,
                                    commentId: report.commentId,
                                    scope: actions.scope,
                                  });
                              }}
                              title="فحص المحتوى وتفاصيل البلاغ"
                            >
                              <span>فحص</span>
                            </button>

                            {isOpen && (
                              <button
                                type="button"
                                className={cn(
                                  styles["actionBtn"],
                                  styles["actionBtnResolve"],
                                )}
                                onClick={() => {
                                  if (actions.scope !== null)
                                    setSelection({
                                      id: report.id,
                                      commentId: report.commentId,
                                      scope: actions.scope,
                                    });
                                }}
                                title="مراجعة قرار إخفاء التعليق"
                              >
                                <EyeOff size={13} />
                                <span>إخفاء</span>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {totalPages > 1 ? (
              <AdminPagination
                currentPage={currentPage}
                totalPages={totalPages}
                totalItems={list.pagination.total}
                itemsPerPage={ITEMS_PER_PAGE}
                onPageChange={setCurrentPage}
                itemName={"بلاغ"}
              />
            ) : null}
          </>
        )}
      </div>

      {selectedReport === null ? null : (
        <AdminReportDetailsModal
          key={`${selectedReport.id}:${actions.scope ?? "denied"}`}
          reportId={selectedReport.id}
          fallbackFocus={search}
          recovery={{ ...actions, pending: dialogAttempts }}
          onClose={() => {
            discardInterruptedDrafts(
              client,
              `detail:report:${selectedReport.id}`,
            );
            setSelection(null);
          }}
        />
      )}
    </div>
  );
}
