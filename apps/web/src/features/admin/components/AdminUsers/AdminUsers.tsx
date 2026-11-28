"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import type { Route } from "next";
import {
  Ban,
  CheckCircle2,
  Eye,
  Gift,
  RotateCcw,
  UserCheck,
  Users,
  UserX,
} from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/Button/Button";
import { SearchBar } from "@/components/ui/SearchBar/SearchBar";
import { SelectMenu } from "@/components/ui/SelectMenu/SelectMenu";
import {
  adminUserQuerySchema,
  adminUserRoleSchema,
  adminUserStatusSchema,
  type adminUserRowSchema,
} from "@fury/contracts";
import type { z } from "zod";
import { useUserListFilters } from "../../context/admin-user-list-context";
import { useAdminUsers } from "../../hooks/admin-users.hooks";
import { adminDate } from "../../model/admin-overview";
import {
  ADMIN_USER_ROLE_LABELS,
  ADMIN_USER_STATUS_LABELS,
} from "../../types/admin.types";
import { AdminAccountStatusDialog } from "../AdminAccountStatusDialog/AdminAccountStatusDialog";
import { AdminNoticeBanner } from "../AdminNoticeBanner/AdminNoticeBanner";
import { cn } from "@/lib/utils";
import { AdminPagination } from "../AdminPagination/AdminPagination";
import { AdminStatCard } from "../AdminStatCard/AdminStatCard";
import styles from "./AdminUsers.module.css";

const USERS_PER_PAGE = 8;
type AdminUser = z.infer<typeof adminUserRowSchema>;

export function AdminUsers() {
  const [filters, setFilters] = useUserListFilters();
  const {
    search,
    status: statusFilter,
    role: roleFilter,
    gifts: giftFilter,
    page: currentPage,
  } = filters;
  const setSearch = (value: string) => {
    setFilters({ ...filters, search: value, page: 1 });
  };
  const setStatusFilter = (value: string) => {
    setFilters({ ...filters, status: value, page: 1 });
  };
  const setGiftFilter = (value: string) => {
    setFilters({ ...filters, gifts: value, page: 1 });
  };
  const setRoleFilter = (value: string) => {
    setFilters({ ...filters, role: value, page: 1 });
  };
  const setCurrentPage = (page: number) => {
    setFilters({ ...filters, page });
  };
  const list = useAdminUsers({
    page: currentPage,
    limit: USERS_PER_PAGE,
    search: search.trim().slice(0, 100) || undefined,
    status: adminUserStatusSchema.safeParse(statusFilter).data,
    role: adminUserRoleSchema.safeParse(roleFilter).data,
    gifts: adminUserQuerySchema.shape.gifts.safeParse(giftFilter).data,
  });
  const totals = useAdminUsers({ page: 1, limit: 1 });
  const paginatedUsers = list.data?.items ?? [];
  const totalPages = list.data?.pagination.totalPages ?? 0;
  const pageLimit =
    list.data === undefined ? currentPage : Math.max(1, totalPages);
  useEffect(() => {
    if (currentPage > pageLimit) setFilters({ ...filters, page: pageLimit });
  }, [currentPage, filters, pageLimit, setFilters]);

  const [notice, setNotice] = useState<{
    type: "warning" | "success" | "info";
    title: string;
    description: string;
  } | null>(null);

  const [statusConfirmation, setStatusConfirmation] = useState<{
    user: AdminUser;
    target: "active" | "suspended";
  } | null>(null);

  const totalCount = totals.data?.pagination.total ?? "—";
  const activeCount = list.data?.counts.active ?? "—";
  const suspendedCount = list.data?.counts.suspended ?? "—";
  const giftHoldersCount = list.data?.counts.hasGifts ?? "—";

  const handleOpenSuspend = (u: AdminUser) => {
    if (u.role === "admin" || u.status !== "active") return;
    setStatusConfirmation({ target: "suspended", user: u });
  };

  return (
    <div className={styles["container"]}>
      {list.isPending ? <p role="status">جارٍ تحميل المستخدمين…</p> : null}
      {list.isError ? (
        <AdminNoticeBanner
          title="تعذر تحميل المستخدمين"
          description="أعد المحاولة لعرض القائمة."
          actionLabel="إعادة المحاولة"
          onAction={() => {
            void list.refetch();
          }}
        />
      ) : null}
      {notice && (
        <AdminNoticeBanner
          title={notice.title}
          description={notice.description}
          variant={notice.type}
          onDismiss={() => {
            setNotice(null);
          }}
        />
      )}

      {/* Metrics Cards */}
      <div className={styles["metricsGrid"]}>
        <AdminStatCard
          title="إجمالي المستخدمين"
          value={totalCount}
          icon={Users}
          description="حسابات المسجلين في المنصة"
        />
        <AdminStatCard
          title="المستخدمين النشطين"
          value={activeCount}
          icon={UserCheck}
          description="حسابات مفعلة دون قيود"
        />
        <AdminStatCard
          title="الحسابات الموقوفة"
          value={suspendedCount}
          icon={UserX}
          description="حسابات مقيدة بسبب بلاغات أو مخالفات"
        />
        <AdminStatCard
          title="مستلمو الهدايا"
          value={giftHoldersCount}
          icon={Gift}
          description="مستخدمون يمتلكون إطارات أو زخارف"
          action={{
            label: "إدارة الهدايا",
            href: "/admin/gifts",
          }}
        />
      </div>

      {/* Controls & Filters */}
      <div className={styles["controlsCard"]}>
        <SearchBar
          type="text"
          containerClassName={styles["searchField"]}
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
          }}
          placeholder="البحث باسم المستخدم أو البريد الإلكتروني..."
          aria-label="البحث عن مستخدم"
        />

        <div className={styles["filtersRow"]}>
          <SelectMenu
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
            }}
            aria-label="تصفية حسب الحالة"
          >
            <option value="all">كل الحالات</option>
            <option value="active">نشط</option>
            <option value="suspended">موقوف</option>
          </SelectMenu>

          <SelectMenu
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value);
            }}
            aria-label="تصفية حسب الدور"
          >
            <option value="all">كل الأدوار</option>
            <option value="user">مستخدم عادي</option>
            <option value="admin">مدير</option>
          </SelectMenu>

          <SelectMenu
            value={giftFilter}
            onChange={(e) => {
              setGiftFilter(e.target.value);
            }}
            aria-label="تصفية حسب الهدايا"
          >
            <option value="all">كل الهدايا</option>
            <option value="has_gifts">يمتلك هدايا تقديرية</option>
            <option value="no_gifts">لا يمتلك هدايا</option>
          </SelectMenu>

          <ButtonLink href={"/admin/gifts/grants"} variant="subtle" size="md">
            <Gift style={{ width: "0.875rem", height: "0.875rem" }} />
            منح هدية جديدة
          </ButtonLink>
        </div>
      </div>

      {/* Users Table */}
      <div className={styles["tableCard"]}>
        {list.isSuccess && paginatedUsers.length === 0 ? (
          <div className={styles["emptyState"]}>
            <Users className={styles["emptyIcon"]} />
            <h3 className={styles["emptyTitle"]}>لا يوجد مستخدمون مطابقون</h3>
            <p className={styles["emptyText"]}>
              لم نتمكن من العثور على أي مستخدم يطابق معايير البحث والتصفية
              المحددة.
            </p>
          </div>
        ) : (
          <div className={styles["tableWrapper"]}>
            <table className={styles["table"]}>
              <thead className={styles["thead"]}>
                <tr>
                  <th className={styles["th"]}>المستخدم</th>
                  <th className={styles["th"]}>الدور</th>
                  <th className={styles["th"]}>الحالة</th>
                  <th className={styles["th"]}>الهدايا</th>
                  <th className={styles["th"]}>تاريخ الانضمام</th>
                  <th className={styles["th"]}>آخر نشاط</th>
                  <th className={styles["th"]}>الإجراءات</th>
                </tr>
              </thead>
              <tbody>
                {paginatedUsers.map((u) => {
                  const isAdmin = u.role === "admin";
                  const isSuspended = u.status === "suspended";

                  return (
                    <tr key={u.id} className={styles["tr"]}>
                      <td className={styles["td"]}>
                        <div className={styles["userCell"]}>
                          <div className={styles["avatar"]}>
                            <span
                              aria-hidden="true"
                              style={{
                                display: "grid",
                                placeItems: "center",
                                height: "100%",
                              }}
                            >
                              {u.name.slice(0, 1)}
                            </span>
                          </div>
                          <div className={styles["userNameCol"]}>
                            <Link
                              href={`/admin/users/${u.id}` as Route}
                              className={styles["userName"]}
                            >
                              {u.name}
                            </Link>
                            <span className={styles["userEmail"]}>
                              {u.email}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className={styles["td"]}>
                        <span
                          className={cn(
                            styles["roleBadge"],
                            u.role === "admin" && styles["roleAdmin"],
                            u.role === "user" && styles["roleUser"],
                          )}
                        >
                          {ADMIN_USER_ROLE_LABELS[u.role]}
                        </span>
                      </td>

                      <td className={styles["td"]}>
                        <span
                          className={cn(
                            styles["statusBadge"],
                            isSuspended
                              ? styles["statusSuspended"]
                              : styles["statusActive"],
                          )}
                        >
                          {isSuspended ? (
                            <Ban
                              style={{ width: "0.75rem", height: "0.75rem" }}
                            />
                          ) : (
                            <CheckCircle2
                              style={{ width: "0.75rem", height: "0.75rem" }}
                            />
                          )}
                          {ADMIN_USER_STATUS_LABELS[u.status]}
                        </span>
                      </td>

                      <td className={styles["td"]}>
                        {u.giftsCount > 0 ? (
                          <Link
                            href={`/admin/users/${u.id}` as Route}
                            className={styles["giftsBadge"]}
                            title="عرض الهدايا في صفحة المستخدم"
                          >
                            <Gift
                              style={{ width: "0.75rem", height: "0.75rem" }}
                            />
                            {String(u.giftsCount)}{" "}
                            {u.giftsCount === 1 ? "هدية" : "هدايا"}
                          </Link>
                        ) : (
                          <span
                            style={{
                              fontSize: "0.8125rem",
                              color: "rgba(255,255,255,0.3)",
                            }}
                          >
                            -
                          </span>
                        )}
                      </td>

                      <td className={styles["td"]}>
                        <span
                          style={{
                            fontSize: "0.8125rem",
                            color: "rgba(255,255,255,0.6)",
                          }}
                        >
                          {adminDate(u.joinedAt)}
                        </span>
                      </td>

                      <td className={styles["td"]}>
                        <span
                          style={{
                            fontSize: "0.8125rem",
                            color: "rgba(255,255,255,0.6)",
                          }}
                        >
                          {adminDate(u.lastActiveAt)}
                        </span>
                      </td>

                      <td className={styles["td"]}>
                        <div className={styles["actionsGroup"]}>
                          <ButtonLink
                            href={`/admin/users/${u.id}` as Route}
                            variant="secondary"
                            size="iconSm"
                            title="عرض التفاصيل وسجل القراءة"
                            aria-label={`عرض تفاصيل ${u.name}`}
                          >
                            <Eye
                              style={{ width: "0.875rem", height: "0.875rem" }}
                            />
                          </ButtonLink>

                          <ButtonLink
                            href={`/admin/gifts/grants?user=${u.id}` as Route}
                            variant="secondary"
                            size="iconSm"
                            title="منح هدية تقديرية لهذا المستخدم"
                            aria-label={`منح هدية لـ ${u.name}`}
                          >
                            <Gift
                              style={{
                                width: "0.875rem",
                                height: "0.875rem",
                                color: "var(--primary)",
                              }}
                            />
                          </ButtonLink>

                          {isSuspended ? (
                            <Button
                              variant="success"
                              size="iconSm"
                              onClick={() => {
                                setStatusConfirmation({
                                  target: "active",
                                  user: u,
                                });
                              }}
                              title="إلغاء تعليق الحساب"
                              aria-label={`إلغاء تعليق ${u.name}`}
                            >
                              <RotateCcw
                                style={{
                                  width: "0.875rem",
                                  height: "0.875rem",
                                }}
                              />
                            </Button>
                          ) : (
                            <Button
                              variant="danger"
                              size="iconSm"
                              onClick={() => {
                                handleOpenSuspend(u);
                              }}
                              disabled={isAdmin || u.status !== "active"}
                              title={
                                isAdmin
                                  ? "لا يمكن تعليق حسابات الإدارة"
                                  : "تعليق حساب المستخدم"
                              }
                              aria-label={`تعليق حساب ${u.name}`}
                            >
                              <Ban
                                style={{
                                  width: "0.875rem",
                                  height: "0.875rem",
                                }}
                              />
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
        )}

        {totalPages > 1 && (
          <div style={{ padding: "1rem" }}>
            <AdminPagination
              currentPage={currentPage}
              totalPages={totalPages}
              totalItems={list.data?.pagination.total ?? 0}
              itemsPerPage={USERS_PER_PAGE}
              onPageChange={setCurrentPage}
              itemName="مستخدم"
            />
          </div>
        )}
      </div>

      {statusConfirmation !== null ? (
        <AdminAccountStatusDialog
          user={statusConfirmation.user}
          target={statusConfirmation.target}
          onCancel={() => {
            setStatusConfirmation(null);
          }}
          onConfirmed={() => {
            const { target, user } = statusConfirmation;
            setNotice({
              type: "success",
              title: target === "active" ? "استعادة النشاط" : "تم تحديث الحساب",
              description: `حساب (${user.name}): ${ADMIN_USER_STATUS_LABELS[target]}.`,
            });
            setStatusConfirmation(null);
          }}
        />
      ) : null}
    </div>
  );
}
