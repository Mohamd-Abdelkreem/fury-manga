"use client";

import React, { useId, useRef, useState, type RefObject } from "react";
import {
  createInterruptedDraftState,
  discardInterruptedDrafts,
} from "@/features/community/hooks/community.access";
import { useQueryClient } from "@tanstack/react-query";
import { commentVisibilitySchema } from "@fury/contracts";
import Link from "next/link";
import type { Route } from "next";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  MessageSquare,
  Search,
  ShieldAlert,
  User,
} from "lucide-react";
import { cn } from "@/lib/utils";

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
  moderationFilterFeedback,
  staleCommunityAction,
  unavailableCommunityTarget,
  type CommunityFeedback,
} from "@/features/community/model/community.feedback";

import { useAdminDialogFocus } from "../../hooks/use-admin-dialog-focus";
import {
  ADMIN_COMMENT_STATUS_LABELS,
  presentAdminComment,
  type LiveAdminComment,
} from "../../types/admin.types";
import { AdminPageHeader } from "../AdminPageHeader/AdminPageHeader";
import { AdminPagination } from "../AdminPagination/AdminPagination";
import { AdminCommentDetailsModal } from "./AdminCommentDetailsModal";
import styles from "./AdminComments.module.css";

const ITEMS_PER_PAGE = 8;
type CommentForQuickHide = Pick<LiveAdminComment, "id" | "version">;
const useInterruptedComment = createInterruptedDraftState<string | null>();
const useInterruptedQuickHide =
  createInterruptedDraftState<CommentForQuickHide | null>();
const useInterruptedHideVersion = createInterruptedDraftState<number>();
type FilterChoice = { id: string; label: string };

const initialQueueFilters = {
  searchQuery: "",
  statusFilter: "all",
  reportedFilter: "all",
  selectedWork: null as FilterChoice | null,
  selectedChapter: null as FilterChoice | null,
  workChoicePage: 1,
  chapterChoicePage: 1,
  currentPage: 1,
};
const useInterruptedQueueFilters =
  createInterruptedDraftState<typeof initialQueueFilters>();

export function AdminComments() {
  const actions = useModerationActions();
  const commentId = useSearchParams().get("commentId");
  return (
    <AdminCommentsQueue
      key={JSON.stringify([actions.scope, commentId])}
      actions={actions}
      paramCommentId={commentId}
    />
  );
}

function AdminCommentsQueue({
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
  const workChoiceStatusId = useId();
  const chapterChoiceStatusId = useId();
  const [filters, setFilters] = useInterruptedQueueFilters(
    "admin",
    `comments-filters:${paramCommentId ?? ""}`,
    () => initialQueueFilters,
  );
  const {
    searchQuery,
    statusFilter,
    reportedFilter,
    selectedWork,
    selectedChapter,
    workChoicePage,
    chapterChoicePage,
    currentPage,
  } = filters;
  const updateFilters = (change: Partial<typeof initialQueueFilters>) => {
    setFilters((current) => ({ ...current, ...change }));
  };
  const setCurrentPage = (currentPage: number) => {
    updateFilters({ currentPage });
  };
  const workFilter = selectedWork?.id ?? "all";
  const chapterFilter = selectedChapter?.id ?? "all";
  const [selected, setSelected] = useInterruptedComment(
    "admin",
    `comments:${paramCommentId ?? ""}`,
    () => paramCommentId,
  );
  const selectedCommentId = actions.scope === null ? null : selected;
  const [hideSelection, setHideSelection] = useInterruptedQuickHide(
    "admin",
    `comments:${paramCommentId ?? ""}`,
    () => null,
  );
  const [feedback, setFeedback] = useState<{
    scope: string | null;
    message: string;
  } | null>(null);
  const visibility = commentVisibilitySchema.safeParse(statusFilter);
  const queue = useModerationQueue({
    kind: "comments",
    filter: {
      page: currentPage,
      ...(searchQuery.trim() ? { q: searchQuery } : {}),
      ...(visibility.success ? { visibility: visibility.data } : {}),
      ...(reportedFilter === "reported_only" ? { reported: true } : {}),
      ...(workFilter === "all" ? {} : { workId: workFilter }),
      ...(chapterFilter === "all" ? {} : { chapterId: chapterFilter }),
    },
  });
  const filterError = moderationFilterFeedback(queue.error);
  const list = queue.data?.kind === "comments" ? queue.data.page : undefined;
  const lastPage = Math.max(1, list?.pagination.totalPages ?? 1);
  const outOfRange = list !== undefined && currentPage > lastPage;
  if (outOfRange && !queue.isFetching) setCurrentPage(lastPage);
  const workQuery = useModerationQueue({
    kind: "choices",
    filter: { kind: "work", page: workChoicePage },
  });
  const chapterQuery = useModerationQueue({
    kind: "choices",
    filter:
      workFilter === "all"
        ? { kind: "work", page: workChoicePage }
        : { kind: "chapter", workId: workFilter, page: chapterChoicePage },
  });
  const workChoices =
    workQuery.data?.kind === "choices" ? workQuery.data.page : undefined;
  const chapterChoices =
    chapterQuery.data?.kind === "choices" ? chapterQuery.data.page : undefined;
  const choiceFailures = [
    { id: workChoiceStatusId, query: workQuery },
    ...(selectedWork === null
      ? []
      : [{ id: chapterChoiceStatusId, query: chapterQuery }]),
  ].filter(({ query }) => query.isError);
  const workErrorId =
    filterError?.field === "body.workId"
      ? filterStatusId
      : choiceFailures.find(
          ({ query }) =>
            moderationFilterFeedback(query.error)?.field === "body.workId",
        )?.id;
  const paginatedComments = (list?.items ?? []).map((comment) =>
    presentAdminComment(comment),
  );
  const quickHideComment = selectedCommentId === null ? hideSelection : null;
  const totalPages = list?.pagination.totalPages ?? 0;
  const metrics = list?.totals;
  const updateFeedback = (message: string) => {
    setFeedback({ scope: actions.scope, message });
  };

  const handleResetFilters = () => {
    setFilters(initialQueueFilters);
  };
  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    statusFilter !== "all" ||
    reportedFilter !== "all" ||
    workFilter !== "all" ||
    chapterFilter !== "all";

  return (
    <div className={styles["container"]}>
      <AdminPageHeader
        breadcrumbs={[
          { label: "لوحة الإدارة", href: "/admin/dashboard" },
          { label: "التعليقات" },
        ]}
        title="إدارة ومراقبة التعليقات"
        description="متابعة تعليقات القراء عبر جميع الأعمال والفصول، والتعامل الفوري مع البلاغات وإخفاء التعليقات المسيئة."
      />

      {/* Metrics Grid */}
      <div className={styles["metricsGrid"]}>
        <div className={styles["metricCard"]}>
          <div
            className={cn(
              styles["metricIconWrap"],
              styles["metricIconWrapPrimary"],
            )}
          >
            <MessageSquare size={20} />
          </div>
          <div className={styles["metricInfo"]}>
            <span className={styles["metricLabel"]}>إجمالي التعليقات</span>
            <span className={styles["metricValue"]}>
              {metrics?.total.toLocaleString("ar-EG") ?? "—"}
            </span>
          </div>
        </div>

        <div className={styles["metricCard"]}>
          <div
            className={cn(
              styles["metricIconWrap"],
              styles["metricIconWrapSuccess"],
            )}
          >
            <CheckCircle2 size={20} />
          </div>
          <div className={styles["metricInfo"]}>
            <span className={styles["metricLabel"]}>تعليقات نشطة</span>
            <span className={styles["metricValue"]}>
              {metrics?.visible.toLocaleString("ar-EG") ?? "—"}
            </span>
          </div>
        </div>

        <div className={styles["metricCard"]}>
          <div
            className={cn(
              styles["metricIconWrap"],
              styles["metricIconWrapWarning"],
            )}
          >
            <ShieldAlert size={20} />
          </div>
          <div className={styles["metricInfo"]}>
            <span className={styles["metricLabel"]}>
              تعليقات تم الإبلاغ عنها
            </span>
            <span className={styles["metricValue"]}>
              {metrics?.reported.toLocaleString("ar-EG") ?? "—"}
            </span>
          </div>
        </div>

        <div className={styles["metricCard"]}>
          <div
            className={cn(
              styles["metricIconWrap"],
              styles["metricIconWrapMuted"],
            )}
          >
            <EyeOff size={20} />
          </div>
          <div className={styles["metricInfo"]}>
            <span className={styles["metricLabel"]}>تعليقات محجوبة</span>
            <span className={styles["metricValue"]}>
              {metrics?.hidden.toLocaleString("ar-EG") ?? "—"}
            </span>
          </div>
        </div>
      </div>

      {/* Search & Filters Controls */}
      <div className={styles["controlsCard"]}>
        <div className={styles["searchField"]}>
          <Search className={styles["searchIcon"]} />
          <input
            type="text"
            className={styles["searchInput"]}
            placeholder="بحث في محتوى التعليق، المستخدم، العمل..."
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
            aria-label="بحث في التعليقات"
          />
        </div>

        <div className={styles["filtersRow"]}>
          <select
            className={styles["filterSelect"]}
            value={statusFilter}
            aria-invalid={filterError?.field === "body.visibility"}
            aria-describedby={
              filterError?.field === "body.visibility"
                ? filterStatusId
                : undefined
            }
            disabled={actions.scope === null}
            onChange={(e) => {
              updateFilters({ statusFilter: e.target.value, currentPage: 1 });
            }}
            aria-label="تصفية حسب الحالة"
          >
            <option value="all">جميع الحالات</option>
            <option value="visible">ظاهر للقراء فقط</option>
            <option value="hidden">محجوب فقط</option>
            <option value="author_deleted">
              {ADMIN_COMMENT_STATUS_LABELS.author_deleted}
            </option>
          </select>

          <select
            className={styles["filterSelect"]}
            value={reportedFilter}
            aria-invalid={filterError?.field === "body.reported"}
            aria-describedby={
              filterError?.field === "body.reported"
                ? filterStatusId
                : undefined
            }
            disabled={actions.scope === null}
            onChange={(e) => {
              updateFilters({ reportedFilter: e.target.value, currentPage: 1 });
            }}
            aria-label="تصفية حسب البلاغات"
          >
            <option value="all">جميع التعليقات</option>
            <option value="reported_only">المبلغ عنها فقط</option>
          </select>

          <select
            className={styles["filterSelect"]}
            value={workFilter}
            aria-invalid={workErrorId !== undefined}
            aria-describedby={workErrorId}
            disabled={actions.scope === null}
            onChange={(e) => {
              const id = e.target.value;
              if (id === workFilter) return;
              updateFilters({
                selectedWork:
                  workChoices?.items.find((choice) => choice.id === id) ?? null,
                currentPage: 1,
                selectedChapter: null,
                chapterChoicePage: 1,
              });
            }}
            aria-label="تصفية حسب العمل"
          >
            <option value="all">جميع الأعمال</option>
            {selectedWork !== null &&
            !workChoices?.items.some(({ id }) => id === workFilter) ? (
              <option value={workFilter}>{selectedWork.label}</option>
            ) : null}
            {workChoices?.items.map(({ id, label }) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
          <FilterChoicePages
            label="الأعمال"
            page={workChoicePage}
            next={workChoices?.pagination.hasNextPage === true}
            onPage={(workChoicePage) => {
              updateFilters({ workChoicePage });
            }}
          />
          {workFilter !== "all" ? (
            <>
              <select
                className={styles["filterSelect"]}
                value={chapterFilter}
                aria-invalid={filterError?.field === "body.chapterId"}
                aria-describedby={
                  filterError?.field === "body.chapterId"
                    ? filterStatusId
                    : undefined
                }
                disabled={actions.scope === null}
                aria-label="تصفية حسب الفصل"
                onChange={(event) => {
                  const selectedId = event.target.value;
                  updateFilters({
                    selectedChapter:
                      selectedId === selectedChapter?.id
                        ? selectedChapter
                        : (chapterChoices?.items.find(
                            ({ id }) => id === selectedId,
                          ) ?? null),
                    currentPage: 1,
                  });
                }}
              >
                <option value="all">جميع الفصول</option>
                {selectedChapter !== null &&
                !chapterChoices?.items.some(
                  ({ id }) => id === chapterFilter,
                ) ? (
                  <option value={selectedChapter.id}>
                    {selectedChapter.label}
                  </option>
                ) : null}
                {chapterChoices?.items.map(({ id, label }) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
              <FilterChoicePages
                label="الفصول"
                page={chapterChoicePage}
                next={chapterChoices?.pagination.hasNextPage === true}
                onPage={(chapterChoicePage) => {
                  updateFilters({ chapterChoicePage });
                }}
              />
            </>
          ) : null}
          {choiceFailures.map(({ id, query }) => (
            <p key={id} id={id} role="status">
              {communityFeedback(query.error, "listFilterChoices").message}{" "}
              <button
                type="button"
                disabled={!query.canRefetch || query.isFetching}
                onClick={() => {
                  void query.refetch();
                }}
              >
                إعادة المحاولة
              </button>
            </p>
          ))}

          {hasActiveFilters && (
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
          pending: actions.pending.filter(
            (entry) =>
              entry.operation === "setVisibility" &&
              entry.commentId !== selectedCommentId &&
              entry.commentId !== quickHideComment?.id,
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
                ? communityFeedback(queue.error, "listAdminComments").message
                : actions.scope === null
                  ? "تعذّر عرض التعليقات بهذا الحساب."
                  : "جارٍ تحميل التعليقات…"}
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
            <MessageSquare className={styles["emptyIcon"]} />
            <div className={styles["emptyTitle"]}>
              {hasActiveFilters
                ? "لا توجد تعليقات مطابقة"
                : "لا توجد تعليقات على هذا المحتوى بعد."}
            </div>
            <div className={styles["emptySubtitle"]}>
              لم نجد أي تعليقات تطابق معايير البحث أو التصفية الحالية. جرب تعديل
              مصطلحات البحث.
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
            {hasActiveFilters && (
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
                    <th className={styles["th"]}>المستخدم</th>
                    <th className={styles["th"]}>العمل والفصل</th>
                    <th className={styles["th"]}>نص التعليق</th>
                    <th className={styles["th"]}>البلاغات</th>
                    <th className={styles["th"]}>الحالة</th>
                    <th className={styles["th"]}>التاريخ</th>
                    <th className={styles["th"]}>الإجراءات</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedComments.map((comment) => {
                    const isHidden = comment.status === "hidden";

                    return (
                      <tr key={comment.id} className={styles["tr"]}>
                        {/* User */}
                        <td className={styles["td"]}>
                          <div className={styles["userCell"]}>
                            <div className={styles["avatar"]}>
                              <User size={14} />
                            </div>
                            <div className={styles["userMeta"]}>
                              <span className={styles["userName"]}>
                                {comment.userName}
                              </span>
                              <span className={styles["userHandle"]}>
                                @{comment.userId}
                              </span>
                            </div>
                          </div>
                        </td>

                        {/* Target Work & Chapter */}
                        <td className={styles["td"]}>
                          <div className={styles["targetCell"]}>
                            <span className={styles["workTitle"]}>
                              {comment.workTitle}
                            </span>
                            <span className={styles["chapterBadge"]}>
                              {comment.chapterNumber === undefined
                                ? "العمل"
                                : `الفصل ${String(comment.chapterNumber)}`}
                            </span>
                          </div>
                        </td>

                        {/* Comment Snippet */}
                        <td className={styles["td"]}>
                          <div className={styles["commentContentCell"]}>
                            <div className={styles["commentText"]}>
                              {comment.content}
                            </div>
                            {comment.content.length > 70 && (
                              <button
                                type="button"
                                className={styles["moreBtn"]}
                                onClick={() => {
                                  setHideSelection(null);
                                  setSelected(comment.id);
                                }}
                              >
                                عرض المزيد
                              </button>
                            )}
                          </div>
                        </td>

                        {/* Reports */}
                        <td className={styles["td"]}>
                          {comment.reportCount > 0 ? (
                            <Link
                              href={
                                `/admin/reports?commentId=${comment.id}` as Route
                              }
                              className={styles["reportsBadge"]}
                              title="عرض تفاصيل البلاغات"
                            >
                              <ShieldAlert size={12} />
                              <span>
                                {comment.reportCount.toLocaleString("ar-EG")}{" "}
                                بلاغ
                              </span>
                            </Link>
                          ) : (
                            <span className={styles["noReports"]}>
                              لا توجد بلاغات
                            </span>
                          )}
                        </td>

                        {/* Status */}
                        <td className={styles["td"]}>
                          <span
                            className={cn(
                              styles["statusBadge"],
                              comment.status !== "visible"
                                ? styles["statusHidden"]
                                : styles["statusActive"],
                            )}
                          >
                            {ADMIN_COMMENT_STATUS_LABELS[comment.status]}
                          </span>
                        </td>

                        {/* Date */}
                        <td className={styles["td"]}>
                          <span className={styles["dateCell"]}>
                            {comment.createdAt}
                          </span>
                        </td>

                        {/* Actions */}
                        <td className={styles["td"]}>
                          <div className={styles["actionsCell"]}>
                            <button
                              type="button"
                              className={styles["actionBtn"]}
                              onClick={() => {
                                setHideSelection(null);
                                setSelected(comment.id);
                              }}
                              title="عرض التفاصيل"
                            >
                              <span>تفاصيل</span>
                            </button>

                            {comment.status ===
                            "author_deleted" ? null : isHidden ? (
                              <button
                                type="button"
                                className={cn(
                                  styles["actionBtn"],
                                  styles["actionBtnRestore"],
                                )}
                                onClick={() => {
                                  void actions
                                    .setVisibility(comment.id, {
                                      visibility: "visible",
                                      expectedVersion: comment.version,
                                    })
                                    .then(
                                      (receipt) => {
                                        updateFeedback(
                                          communityReceiptFeedback(receipt),
                                        );
                                      },
                                      (failure: unknown) => {
                                        updateFeedback(
                                          communityFeedback(
                                            failure,
                                            "setVisibility",
                                          ).message,
                                        );
                                      },
                                    );
                                }}
                                disabled={actions.pending.some(
                                  (entry) => entry.commentId === comment.id,
                                )}
                                title="استعادة ظهور التعليق"
                              >
                                <Eye size={13} />
                                <span>استعادة</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                className={cn(
                                  styles["actionBtn"],
                                  styles["actionBtnHide"],
                                )}
                                onClick={() => {
                                  if (actions.scope !== null)
                                    setHideSelection({
                                      id: comment.id,
                                      version: comment.version,
                                    });
                                }}
                                disabled={actions.pending.some(
                                  (entry) => entry.commentId === comment.id,
                                )}
                                title="إخفاء التعليق عن القراء"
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
                itemName={"تعليق"}
              />
            ) : null}
          </>
        )}
      </div>

      {selectedCommentId !== null ? (
        <AdminCommentDetailsModal
          key={`${selectedCommentId}:${actions.scope ?? "denied"}`}
          commentId={selectedCommentId}
          fallbackFocus={search}
          onClose={() => {
            discardInterruptedDrafts(
              client,
              `detail:comment:${selectedCommentId}`,
            );
            setSelected(null);
          }}
        />
      ) : null}
      {quickHideComment !== null && actions.scope !== null ? (
        <QuickHideComment
          key={`${quickHideComment.id}:${actions.scope}`}
          comment={quickHideComment}
          initialName={
            paginatedComments.find(({ id }) => id === quickHideComment.id)
              ?.userName ?? ""
          }
          fallbackFocus={search}
          onClose={() => {
            discardInterruptedDrafts(
              client,
              `detail:comment:${quickHideComment.id}`,
            );
            setHideSelection(null);
          }}
          onSuccess={updateFeedback}
        />
      ) : null}
    </div>
  );
}

function FilterChoicePages({
  label,
  page,
  next,
  onPage,
}: {
  label: string;
  page: number;
  next: boolean;
  onPage: (page: number) => void;
}) {
  if (page === 1 && !next) return null;
  return (
    <span>
      <button
        type="button"
        disabled={page === 1}
        onClick={() => {
          onPage(page - 1);
        }}
      >
        خيارات {label} السابقة
      </button>
      <button
        type="button"
        disabled={!next}
        onClick={() => {
          onPage(page + 1);
        }}
      >
        خيارات {label} التالية
      </button>
    </span>
  );
}

function QuickHideComment({
  comment: initial,
  initialName,
  fallbackFocus,
  onClose,
  onSuccess,
}: {
  comment: CommentForQuickHide;
  initialName: string;
  fallbackFocus: RefObject<HTMLInputElement | null>;
  onClose: () => void;
  onSuccess: (message: string) => void;
}) {
  const context = { kind: "comment", id: initial.id } as const;
  const detail = useModerationDetail(context);
  const current =
    detail.data?.kind === "comment" ? detail.data.detail.comment : undefined;
  const comment =
    current === undefined ? undefined : presentAdminComment(current);
  const actions = useModerationActions(context);
  const draft = useModerationDraft(context, "quick-hide");
  const [feedback, setFeedback] = useState<CommunityFeedback | null>(null);
  const [reviewedVersion, setReviewedVersion, restoring] =
    useInterruptedHideVersion(
      "admin",
      `quick-hide:${initial.id}`,
      () => initial.version,
      `detail:comment:${initial.id}`,
    );
  const { dialogRef, onDialogKeyDown } = useAdminDialogFocus({
    isOpen: true,
    onClose,
    fallbackFocus,
  });
  const reason = useRef<HTMLTextAreaElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const recoveryStatus = useRef<HTMLParagraphElement>(null);
  const id = useId();
  const busy = actions.pending.some((entry) => entry.commentId === initial.id);
  const needsReview =
    comment !== undefined && reviewedVersion !== comment.version;
  const unavailable =
    actions.scope === null ||
    (detail.error instanceof CommunityError &&
      detail.error.code === "COMMUNITY_UNAVAILABLE");
  const disabled =
    busy ||
    unavailable ||
    current === undefined ||
    detail.isError ||
    comment?.status !== "visible";
  const reviewStatus =
    comment !== undefined && comment.status !== "visible"
      ? unavailableCommunityTarget
      : needsReview
        ? staleCommunityAction
        : null;
  const status =
    reviewStatus === null
      ? feedback?.message
      : feedback?.message === closedCommunityAction
        ? `${closedCommunityAction} ${reviewStatus}`
        : reviewStatus;
  const complete = (
    receipt: Awaited<ReturnType<typeof actions.setVisibility>>,
  ) => {
    const message = communityReceiptFeedback(receipt);
    if (receipt.state === "committed") {
      onSuccess(message);
      onClose();
    } else {
      setFeedback({ message });
    }
  };
  return (
    <div
      className={styles["modalBackdrop"]}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby={id}
      ref={dialogRef}
      onKeyDown={onDialogKeyDown}
      tabIndex={-1}
    >
      <form
        className={styles["modalContent"]}
        onClick={(event) => {
          event.stopPropagation();
        }}
        style={{ maxWidth: "480px" }}
        onSubmit={(event) => {
          event.preventDefault();
          if (disabled || needsReview) return;
          const focusInForm = event.currentTarget.contains(
            document.activeElement,
          );
          if (focusInForm) cancel.current?.focus();
          void actions
            .setVisibility(initial.id, {
              visibility: "hidden",
              expectedVersion: reviewedVersion,
              reason: draft.value.trim() || "مخالف لسياسة المجتمع",
            })
            .then(complete, (failure: unknown) => {
              const correction = communityFeedback(failure, "setVisibility", {
                reason: draft.value,
              });
              setFeedback(correction);
              if (
                correction.field === "body.reason" &&
                (!focusInForm || document.activeElement === cancel.current)
              )
                reason.current?.focus();
            });
        }}
      >
        <div className={styles["modalHeader"]}>
          <div className={styles["modalTitle"]} id={id}>
            <AlertTriangle size={18} className="text-destructive" />
            تأكيد إخفاء التعليق
          </div>
        </div>
        <div className={styles["modalBody"]}>
          <p>
            هل أنت متأكد من رغبتك في إخفاء تعليق المستخدم{" "}
            <strong>
              {unavailable
                ? ""
                : (comment?.userName ?? (restoring ? "" : initialName))}
            </strong>
            ؟ سيُحجب عن القراء.
          </p>
          {!unavailable && (!restoring || comment !== undefined) ? (
            <textarea
              ref={reason}
              className={styles["reasonInput"]}
              placeholder="سبب الإخفاء (اختياري: سب، حرق، إعلان...)"
              aria-label="سبب الإخفاء"
              value={draft.value}
              readOnly={busy}
              onChange={(event) => {
                draft.setValue(event.target.value);
              }}
              aria-invalid={feedback?.field === "body.reason"}
              aria-describedby={
                feedback?.field === "body.reason" ? `${id}-status` : undefined
              }
            />
          ) : null}
          {detail.isError ? (
            <p role="status">
              {communityFeedback(detail.error, "getAdminComment").message}{" "}
              <button
                type="button"
                onClick={() => {
                  void detail.refetch();
                }}
              >
                إعادة المحاولة
              </button>
            </p>
          ) : current === undefined && !unavailable ? (
            <p role="status">جارٍ تحميل تفاصيل التعليق…</p>
          ) : null}
          {!unavailable && needsReview && comment.status === "visible" ? (
            <p className={styles["commentFullCard"]}>{comment.content}</p>
          ) : null}
          {status ? (
            <p
              id={`${id}-status`}
              ref={recoveryStatus}
              tabIndex={-1}
              role="status"
            >
              {status}
            </p>
          ) : null}
          <CommunityRecovery
            actions={actions}
            focusAfterRecovery={recoveryStatus}
            fallbackRecoveryFocus={dialogRef}
            onReceipt={complete}
            onFailure={(failure) => {
              setFeedback(communityFeedback(failure, "getReceipt"));
            }}
          />
        </div>
        <div className={styles["modalFooter"]}>
          {needsReview && !disabled ? (
            <button
              type="button"
              className={styles["actionBtn"]}
              onClick={() => {
                setReviewedVersion(comment.version);
                setFeedback(null);
              }}
            >
              راجعت أحدث نسخة
            </button>
          ) : null}
          <button
            type="button"
            ref={cancel}
            className={styles["cancelBtn"]}
            onClick={onClose}
          >
            إلغاء
          </button>
          <button
            type="submit"
            className={cn(styles["confirmBtn"], styles["actionBtnHide"])}
            disabled={disabled || needsReview}
          >
            إخفاء التعليق
          </button>
        </div>
      </form>
    </div>
  );
}
