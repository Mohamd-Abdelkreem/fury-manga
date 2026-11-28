"use client";

import React, { useState } from "react";
import Link from "next/link";
import type { Route } from "next";
import {
  Archive,
  CheckCircle2,
  Clock,
  Inbox,
  Mail,
  MailCheck,
} from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/Button/Button";
import { SearchBar } from "@/components/ui/SearchBar/SearchBar";
import { SelectMenu } from "@/components/ui/SelectMenu/SelectMenu";
import { cn } from "@/lib/utils";
import { supportListQuerySchema } from "@fury/contracts";
import { ISSUE_TYPES } from "@/features/support/data/issueTypes";
import { useAdminInbox } from "../../hooks/admin-support.hooks";
import { useAdminSupportActions } from "../../hooks/use-admin-contact-actions";
import {
  presentSupportMessage,
  supportAction,
} from "../../model/admin-support";
import { AdminNoticeBanner } from "../AdminNoticeBanner/AdminNoticeBanner";
import type { AdminContactStatus } from "../../types/admin.types";
import { ADMIN_CONTACT_STATUS_LABELS } from "../../types/admin.types";
import { AdminPageHeader } from "../AdminPageHeader/AdminPageHeader";
import { AdminPagination } from "../AdminPagination/AdminPagination";
import styles from "./AdminContact.module.css";

const ITEMS_PER_PAGE = 8;
const categoryLabels = Object.fromEntries(
  ISSUE_TYPES.map(({ value, label }) => [value, label]),
);

export function AdminContact() {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [senderFilter, setSenderFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [failure, setFailure] = useState(false);
  const { status, sender, issueType } = supportListQuerySchema.shape;
  const list = useAdminInbox({
    page: currentPage,
    limit: ITEMS_PER_PAGE,
    search: searchQuery.trim().slice(0, 100) || undefined,
    status: status.safeParse(statusFilter).data,
    sender: sender.safeParse(senderFilter).data,
    kind: categoryFilter === "contact" ? "contact" : undefined,
    issueType: issueType.safeParse(categoryFilter).data,
  });
  const actions = useAdminSupportActions();
  const paginatedMessages = list.data?.items.map(presentSupportMessage) ?? [];
  const metrics = list.data?.counts;
  const totalPages = list.data?.pagination.totalPages ?? 0;
  if (list.data !== undefined && currentPage > Math.max(totalPages, 1))
    setCurrentPage(Math.max(totalPages, 1));

  async function changeStatus(
    message: (typeof paginatedMessages)[number],
    target: AdminContactStatus,
  ) {
    if (
      actions.pending ||
      message.status === target ||
      message.status === "archived"
    )
      return;
    setFailure(false);
    try {
      await actions.changeStatus(
        message.id,
        {
          action: supportAction(message.status, target),
          expectedVersion: message.version,
        },
        target,
      );
    } catch {
      setFailure(true);
    }
  }

  const handleResetFilters = () => {
    setCurrentPage(1);
    setSearchQuery("");
    setStatusFilter("all");
    setSenderFilter("all");
    setCategoryFilter("all");
  };

  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    statusFilter !== "all" ||
    senderFilter !== "all" ||
    categoryFilter !== "all";

  return (
    <div className={styles["container"]}>
      {failure ? (
        <AdminNoticeBanner
          title="تعذر تحديث الرسالة"
          description="راجع حالة الرسالة ثم أعد المحاولة."
          onDismiss={() => {
            setFailure(false);
          }}
        />
      ) : null}
      {list.isError ? (
        <AdminNoticeBanner
          title="تعذر تحميل الرسائل"
          description="أعد المحاولة لعرض صندوق الرسائل."
          actionLabel="إعادة المحاولة"
          onAction={() => {
            void list.refetch();
          }}
        />
      ) : null}
      {list.isPending ? <p role="status">جارٍ تحميل رسائل التواصل…</p> : null}
      <AdminPageHeader
        breadcrumbs={[
          { label: "لوحة الإدارة", href: "/admin/dashboard" },
          { label: "رسائل التواصل" },
        ]}
        title="صندوق رسائل التواصل"
        description="إدارة استفسارات الزوار وطلبات الانضمام لفرق العمل والشكاوى الفنية، ومتابعة الردود المباشرة."
      />

      {/* Metrics Grid */}
      <div className={styles["metricsGrid"]}>
        <div className={styles["metricCard"]}>
          <div
            className={cn(
              styles["metricIconWrap"],
              styles["metricIconWrapUnread"],
            )}
          >
            <Mail size={20} />
          </div>
          <div className={styles["metricInfo"]}>
            <span className={styles["metricLabel"]}>
              رسائل جديدة غير مقروءة
            </span>
            <span className={styles["metricValue"]}>
              {(metrics?.unread ?? "—").toLocaleString("ar-EG")}
            </span>
          </div>
        </div>

        <div className={styles["metricCard"]}>
          <div
            className={cn(
              styles["metricIconWrap"],
              styles["metricIconWrapOpen"],
            )}
          >
            <Clock size={20} />
          </div>
          <div className={styles["metricInfo"]}>
            <span className={styles["metricLabel"]}>قيد المتابعة</span>
            <span className={styles["metricValue"]}>
              {(metrics?.open ?? "—").toLocaleString("ar-EG")}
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
            <span className={styles["metricLabel"]}>تمت معالجتها</span>
            <span className={styles["metricValue"]}>
              {(metrics?.resolved ?? "—").toLocaleString("ar-EG")}
            </span>
          </div>
        </div>

        <div className={styles["metricCard"]}>
          <div
            className={cn(
              styles["metricIconWrap"],
              styles["metricIconWrapArchived"],
            )}
          >
            <Archive size={20} />
          </div>
          <div className={styles["metricInfo"]}>
            <span className={styles["metricLabel"]}>رسائل مؤرشفة</span>
            <span className={styles["metricValue"]}>
              {(metrics?.archived ?? "—").toLocaleString("ar-EG")}
            </span>
          </div>
        </div>
      </div>

      {/* Controls Card */}
      <div className={styles["controlsCard"]}>
        <SearchBar
          type="text"
          containerClassName={styles["searchField"]}
          placeholder="بحث بالمرسل، البريد، العنوان أو المحتوى..."
          value={searchQuery}
          onChange={(e) => {
            setCurrentPage(1);
            setSearchQuery(e.target.value);
          }}
          aria-label="بحث في رسائل التواصل"
        />

        <div className={styles["filtersRow"]}>
          <SelectMenu
            value={statusFilter}
            onChange={(e) => {
              setCurrentPage(1);
              setStatusFilter(e.target.value);
            }}
            aria-label="تصفية حسب الحالة"
          >
            <option value="all">جميع الحالات</option>
            <option value="unread">غير مقروءة فقط</option>
            <option value="open">قيد المتابعة</option>
            <option value="resolved">تمت المعالجة</option>
            <option value="archived">مؤرشفة</option>
          </SelectMenu>

          <SelectMenu
            value={senderFilter}
            onChange={(e) => {
              setCurrentPage(1);
              setSenderFilter(e.target.value);
            }}
            aria-label="تصفية حسب نوع المرسل"
          >
            <option value="all">جميع المرسلين</option>
            <option value="visitor">زوار فقط</option>
            <option value="registered">أعضاء مسجلين فقط</option>
          </SelectMenu>

          <SelectMenu
            value={categoryFilter}
            onChange={(e) => {
              setCurrentPage(1);
              setCategoryFilter(e.target.value);
            }}
            aria-label="تصفية حسب التصنيف"
          >
            <option value="all">جميع التصنيفات</option>
            <option value="contact">رسائل التواصل</option>
            {ISSUE_TYPES.map(({ value: cat }) => (
              <option key={cat} value={cat}>
                {categoryLabels[cat] ?? cat}
              </option>
            ))}
          </SelectMenu>

          {hasActiveFilters && (
            <Button
              variant="ghost"
              size="md"
              className={styles["resetBtn"]}
              onClick={handleResetFilters}
            >
              إعادة الضبط
            </Button>
          )}
        </div>
      </div>

      {/* Table Card */}
      <div className={styles["tableCard"]}>
        {list.isSuccess && paginatedMessages.length === 0 ? (
          <div className={styles["emptyState"]}>
            <Inbox className={styles["emptyIcon"]} />
            <div className={styles["emptyTitle"]}>صندوق الرسائل فارغ</div>
            <div className={styles["emptySubtitle"]}>
              لم نتمكن من العثور على أي رسائل تطابق معايير البحث والتصفية.
            </div>
            {hasActiveFilters && (
              <Button
                variant="secondary"
                size="sm"
                onClick={handleResetFilters}
              >
                مسح التصفية
              </Button>
            )}
          </div>
        ) : (
          <>
            <div className={styles["tableWrapper"]}>
              <table className={styles["table"]}>
                <thead className={styles["thead"]}>
                  <tr>
                    <th className={styles["th"]}>المرسل</th>
                    <th className={styles["th"]}>التصنيف</th>
                    <th className={styles["th"]}>الموضوع والمعاينة</th>
                    <th className={styles["th"]}>الحالة</th>
                    <th className={styles["th"]}>التاريخ</th>
                    <th className={styles["th"]}>الإجراءات</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedMessages.map((msg) => {
                    const isUnread = msg.status === "unread";

                    return (
                      <tr
                        key={msg.id}
                        className={cn(
                          styles["tr"],
                          isUnread && styles["trUnread"],
                        )}
                      >
                        {/* Sender */}
                        <td className={styles["td"]}>
                          <div className={styles["senderCell"]}>
                            <div className={styles["senderNameRow"]}>
                              {isUnread && (
                                <span
                                  className={styles["unreadDot"]}
                                  title="رسالة جديدة"
                                />
                              )}
                              <span className={styles["senderName"]}>
                                {msg.name}
                              </span>
                            </div>
                            <span className={styles["senderEmail"]}>
                              {msg.email}
                            </span>
                          </div>
                        </td>

                        {/* Category */}
                        <td className={styles["td"]}>
                          <span className={styles["categoryBadge"]}>
                            {categoryLabels[msg.category ?? ""] ??
                              "رسالة تواصل"}
                          </span>
                        </td>

                        {/* Subject & Preview */}
                        <td className={styles["td"]}>
                          <div className={styles["messageSubjectCell"]}>
                            <Link
                              href={`/admin/contact/${msg.id}` as Route}
                              className={cn(
                                styles["subjectLink"],
                                isUnread && styles["subjectUnread"],
                              )}
                            >
                              {msg.subject}
                            </Link>
                            <span className={styles["messageSnippet"]}>
                              {msg.message}
                            </span>
                          </div>
                        </td>

                        {/* Status */}
                        <td className={styles["td"]}>
                          <span
                            className={cn(
                              styles["statusBadge"],
                              msg.status === "unread" && styles["statusUnread"],
                              msg.status === "open" && styles["statusOpen"],
                              msg.status === "resolved" &&
                                styles["statusResolved"],
                              msg.status === "archived" &&
                                styles["statusArchived"],
                            )}
                          >
                            {ADMIN_CONTACT_STATUS_LABELS[msg.status]}
                          </span>
                        </td>

                        {/* Date */}
                        <td className={styles["td"]}>
                          <span
                            style={{
                              fontSize: "0.8125rem",
                              color: "rgba(255, 255, 255, 0.5)",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {msg.createdAt}
                          </span>
                        </td>

                        {/* Actions */}
                        <td className={styles["td"]}>
                          <div className={styles["actionsCell"]}>
                            <ButtonLink
                              href={`/admin/contact/${msg.id}` as Route}
                              variant="secondary"
                              size="xs"
                              title="عرض تفاصيل الرسالة والرد"
                            >
                              <span>عرض</span>
                            </ButtonLink>

                            <Button
                              variant="secondary"
                              size="iconSm"
                              disabled={
                                actions.pending || msg.status === "archived"
                              }
                              onClick={() => {
                                void changeStatus(
                                  msg,
                                  msg.status === "unread" ? "open" : "unread",
                                );
                              }}
                              title={
                                isUnread ? "تعيين كمقروءة" : "تعيين كغير مقروءة"
                              }
                            >
                              {isUnread ? (
                                <MailCheck size={13} />
                              ) : (
                                <Mail size={13} />
                              )}
                            </Button>

                            {msg.status !== "archived" && (
                              <Button
                                variant="secondary"
                                size="iconSm"
                                onClick={() => {
                                  void changeStatus(msg, "archived");
                                }}
                                title="أرشفة الرسالة"
                              >
                                <Archive size={13} />
                              </Button>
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
                totalItems={list.data?.pagination.total ?? 0}
                itemsPerPage={ITEMS_PER_PAGE}
                onPageChange={setCurrentPage}
                itemName={"رسالة"}
              />
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
