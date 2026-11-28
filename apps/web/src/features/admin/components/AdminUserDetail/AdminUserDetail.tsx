"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import type { Route } from "next";
import { Button, ButtonLink } from "@/components/ui/Button/Button";
import {
  AlertCircle,
  Award,
  Ban,
  Bookmark,
  BookOpen,
  Gift,
  RotateCcw,
  Shield,
  Trash2,
} from "lucide-react";
import { giftIdSchema } from "@fury/contracts";
import { useAdminUser } from "../../hooks/admin-users.hooks";
import { useAdminSession } from "../../hooks/admin-session.hooks";
import { useAccountNoteAction } from "../../hooks/use-admin-user-actions";
import { useGiftGrantActions } from "../../hooks/use-admin-gift-actions";
import { useGiftHistory } from "../../hooks/admin-gifts.hooks";
import { presentAdminUser } from "../../model/admin-users";
import { adminDate } from "../../model/admin-overview";
import { FeatureState } from "@/components/ui/FeatureState/FeatureState";
import { ContractRequestError } from "@/services/api/contract-request";
import {
  ADMIN_GIFT_TYPE_LABELS,
  ADMIN_USER_ROLE_LABELS,
  ADMIN_USER_STATUS_LABELS,
} from "../../types/admin.types";
import { AdminAccountStatusDialog } from "../AdminAccountStatusDialog/AdminAccountStatusDialog";
import { AdminConfirmDialog } from "../AdminConfirmDialog/AdminConfirmDialog";
import { AdminNoticeBanner } from "../AdminNoticeBanner/AdminNoticeBanner";
import { AdminPagination } from "../AdminPagination/AdminPagination";
import { AdminUserNoteForm } from "./AdminUserNoteForm";
import styles from "./AdminUserDetail.module.css";

interface AdminUserDetailProps {
  userId: string;
}

const grantsPerPage = 20;

export function AdminUserDetail({ userId }: AdminUserDetailProps) {
  const { scope } = useAdminSession();
  const id = giftIdSchema.safeParse(userId).data;
  if (scope === null) return null;
  return <UserDetailView key={`${scope}:${id ?? userId}`} id={id} />;
}

function UserDetailView({ id }: { id: string | undefined }) {
  const detail = useAdminUser(id);
  // A failed read can hide the editor while the same administrator reviews this account.
  const noteDraft = useAccountNoteAction(id);
  const grants = useGiftGrantActions();
  const [grantPage, setGrantPage] = useState(1);
  const owned = useGiftHistory(
    { page: grantPage, limit: grantsPerPage, userId: id, status: "active" },
    detail.data !== undefined && id !== undefined,
  );
  const pagination = owned.data?.pagination;
  if (
    pagination !== undefined &&
    grantPage > Math.max(1, pagination.totalPages)
  )
    setGrantPage(Math.max(1, pagination.totalPages));
  const user =
    detail.data === undefined ? undefined : presentAdminUser(detail.data);

  const [notice, setNotice] = useState<{
    type: "warning" | "success" | "info";
    title: string;
    description: string;
  } | null>(null);

  const [statusConfirmation, setStatusConfirmation] = useState<{
    target: "active" | "suspended";
    version: number;
  } | null>(null);
  const [revokeDialog, setRevokeDialog] = useState<{
    isOpen: boolean;
    grantId: string;
    giftName: string;
  }>({
    isOpen: false,
    grantId: "",
    giftName: "",
  });

  if (user === undefined && detail.isPending && id !== undefined)
    return (
      <FeatureState
        kind="loading"
        title="جارٍ تحميل المستخدم"
        message="جارٍ جلب بيانات الحساب."
      />
    );
  if (
    detail.isError &&
    !(
      detail.error instanceof ContractRequestError &&
      detail.error.status === 404
    )
  )
    return (
      <FeatureState
        kind="error"
        title="تعذر تحميل المستخدم"
        message="أعد المحاولة لعرض بيانات الحساب."
        actionLabel="إعادة المحاولة"
        onRetry={() => {
          void detail.refetch();
        }}
      />
    );
  if (!user) {
    return (
      <div className={styles["container"]}>
        <div className={styles["card"]}>
          <div className={styles["emptyState"]}>
            <AlertCircle
              style={{
                width: "3rem",
                height: "3rem",
                color: "#ef4444",
                margin: "0 auto 1rem",
              }}
            />
            <h2 style={{ color: "#fff", marginBottom: "0.5rem" }}>
              المستخدم غير موجود
            </h2>
            <p
              style={{ color: "rgba(255,255,255,0.5)", marginBottom: "1.5rem" }}
            >
              تعذر العثور على بيانات المستخدم المطلوب في النظام.
            </p>
            <Link href={"/admin/users"} className={styles["btnPrimary"]}>
              العودة لقائمة المستخدمين
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const isAdmin = user.role === "admin";
  const isSuspended = user.status === "suspended";

  async function handleConfirmRevoke() {
    if (!revokeDialog.grantId || grants.pending) return;
    try {
      await grants.revoke({ grantId: revokeDialog.grantId });
      setNotice({
        type: "success",
        title: "تم سحب الهدية",
        description: `سُحبت هدية (${revokeDialog.giftName}) من الحساب.`,
      });
      setRevokeDialog({ isOpen: false, grantId: "", giftName: "" });
    } catch {
      setNotice({
        type: "warning",
        title: "تعذر تأكيد السحب",
        description: "تحقق من السجل ثم أعد المحاولة.",
      });
    }
  }

  return (
    <div className={styles["container"]}>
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

      {/* Profile Header Card */}
      <div className={styles["profileCard"]}>
        <div className={styles["profileMain"]}>
          <div className={styles["avatar"]}>
            <span
              aria-hidden="true"
              style={{ display: "grid", placeItems: "center", height: "100%" }}
            >
              {user.name.slice(0, 1)}
            </span>
          </div>
          <div className={styles["profileInfo"]}>
            <div className={styles["nameRow"]}>
              <h1 className={styles["name"]}>{user.name}</h1>
              <span
                style={{
                  fontSize: "0.75rem",
                  padding: "0.2rem 0.6rem",
                  borderRadius: "9999px",
                  background:
                    user.role === "admin"
                      ? "rgba(239, 68, 68, 0.15)"
                      : "rgba(255, 255, 255, 0.06)",
                  color:
                    user.role === "admin"
                      ? "#ff6b6b"
                      : "rgba(255, 255, 255, 0.8)",
                  fontWeight: 700,
                  border: "1px solid rgba(255, 255, 255, 0.1)",
                }}
              >
                {ADMIN_USER_ROLE_LABELS[user.role]}
              </span>
              <span
                style={{
                  fontSize: "0.75rem",
                  padding: "0.2rem 0.6rem",
                  borderRadius: "9999px",
                  background: isSuspended
                    ? "rgba(239, 68, 68, 0.15)"
                    : "rgba(34, 197, 94, 0.15)",
                  color: isSuspended ? "#f87171" : "#4ade80",
                  fontWeight: 700,
                  border: isSuspended
                    ? "1px solid rgba(239, 68, 68, 0.3)"
                    : "1px solid rgba(34, 197, 94, 0.3)",
                }}
              >
                {ADMIN_USER_STATUS_LABELS[user.status]}
              </span>
            </div>

            <p className={styles["email"]}>{user.email}</p>

            <div className={styles["metaRow"]}>
              <span>معرّف المستخدم: {user.id}</span>
              <span>•</span>
              <span>تاريخ الانضمام: {user.joinedAt}</span>
              <span>•</span>
              <span>آخر ظهور: {user.lastActiveAt}</span>
            </div>
          </div>
        </div>

        <div className={styles["profileActions"]}>
          <ButtonLink
            href={`/admin/gifts/grants?user=${user.id}` as Route}
            variant="primary"
            size="md"
          >
            <Gift style={{ width: "1rem", height: "1rem" }} />
            منح هدية تقديرية
          </ButtonLink>

          {isSuspended ? (
            <Button
              variant="secondary"
              size="md"
              onClick={() => {
                setStatusConfirmation({
                  target: "active",
                  version: user.statusVersion,
                });
              }}
            >
              <RotateCcw
                style={{ width: "1rem", height: "1rem", color: "#4ade80" }}
              />
              إلغاء تعليق الحساب
            </Button>
          ) : (
            <Button
              variant="danger"
              size="md"
              onClick={() => {
                setStatusConfirmation({
                  target: "suspended",
                  version: user.statusVersion,
                });
              }}
              disabled={isAdmin || user.status !== "active"}
              title={
                isAdmin ? "لا يمكن تعليق حسابات الإدارة" : "تعليق حساب المستخدم"
              }
            >
              <Ban style={{ width: "1rem", height: "1rem" }} />
              تعليق الحساب
            </Button>
          )}
        </div>
      </div>

      {/* 2x2 Grid for Content Panels */}
      <div className={styles["grid2"]}>
        {/* Panel 1: Reading Progress */}
        <div className={styles["card"]}>
          <div className={styles["cardHeader"]}>
            <h2 className={styles["cardTitle"]}>
              <BookOpen className={styles["cardIcon"]} />
              سجل القراءة والمتابعة
            </h2>
            <span className={styles["countBadge"]}>
              {String(user.totals.readingProgress)}
            </span>
          </div>

          {user.readingProgress.length === 0 ? (
            <p className={styles["emptyState"]}>
              لا توجد سجلات قراءة مسجلة لهذا المستخدم حتى الآن.
            </p>
          ) : (
            <div className={styles["readingList"]}>
              {user.readingProgress.map((item) => (
                <div key={item.workId} className={styles["readingItem"]}>
                  <div>
                    <div className={styles["readingItemTitle"]}>
                      {item.workTitle}
                    </div>
                    <div className={styles["readingItemChapter"]}>
                      آخر فصل: الفصل {String(item.lastChapterNumber)} -{" "}
                      {item.lastChapterTitle}
                    </div>
                  </div>
                  <div className={styles["readingItemDate"]}>
                    {item.lastReadAt}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Panel 2: Bookmarks */}
        <div className={styles["card"]}>
          <div className={styles["cardHeader"]}>
            <h2 className={styles["cardTitle"]}>
              <Bookmark className={styles["cardIcon"]} />
              قائمة المحفوظات (المفضلة)
            </h2>
            <span className={styles["countBadge"]}>
              {String(user.totals.bookmarks)}
            </span>
          </div>

          {user.bookmarks.length === 0 ? (
            <p className={styles["emptyState"]}>
              لم يقم المستخدم بحفظ أي أعمال في المفضلة بعد.
            </p>
          ) : (
            <div className={styles["bookmarksGrid"]}>
              {user.bookmarks.map((bm) => (
                <div key={bm.workId} className={styles["bookmarkCard"]}>
                  <div className={styles["bookmarkThumb"]}>
                    {bm.coverImage === null ? (
                      <BookOpen aria-hidden="true" />
                    ) : (
                      <Image
                        src={bm.coverImage}
                        alt={bm.workTitle}
                        fill
                        sizes="140px"
                        style={{ objectFit: "cover" }}
                        unoptimized
                      />
                    )}
                  </div>
                  <h4 className={styles["bookmarkTitle"]} title={bm.workTitle}>
                    {bm.workTitle}
                  </h4>
                  <span
                    style={{
                      fontSize: "0.7rem",
                      color: "rgba(255,255,255,0.45)",
                      padding: "0 0.5rem",
                    }}
                  >
                    {String(bm.totalChapters)} فصول
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Panel 3: Owned Gifts */}
        <div className={styles["card"]}>
          <div className={styles["cardHeader"]}>
            <h2 className={styles["cardTitle"]}>
              <Gift className={styles["cardIcon"]} />
              الهدايا التقديرية المملوكة
            </h2>
            <span className={styles["countBadge"]}>
              {String(pagination?.total ?? user.totals.ownedGifts)}
            </span>
          </div>

          {owned.isError ? (
            <AdminNoticeBanner
              title="تعذر تحميل الهدايا"
              description="أعد المحاولة لعرض الهدايا المملوكة."
              actionLabel="إعادة المحاولة"
              onAction={() => {
                void owned.refetch();
              }}
            />
          ) : owned.data === undefined ? (
            <p role="status">جارٍ تحميل الهدايا…</p>
          ) : owned.data.items.length === 0 ? (
            <div style={{ textAlign: "center", padding: "1.5rem 0" }}>
              <p className={styles["emptyState"]}>
                لا يمتلك هذا المستخدم أي هدايا تقديرية مخصصة.
              </p>
              <Link
                href={`/admin/gifts/grants?user=${user.id}` as Route}
                className={styles["btnSecondary"]}
                style={{ marginTop: "0.5rem", display: "inline-flex" }}
              >
                <Gift style={{ width: "0.875rem", height: "0.875rem" }} />
                منح هدية لهذا الحساب
              </Link>
            </div>
          ) : (
            <div className={styles["giftsList"]}>
              {owned.data.items.map((gift) => (
                <div key={gift.id} className={styles["giftItem"]}>
                  <div className={styles["giftInfo"]}>
                    <span className={styles["giftName"]}>
                      <Award
                        style={{
                          width: "1rem",
                          height: "1rem",
                          color: "var(--primary)",
                        }}
                      />
                      {gift.giftName}
                      <span
                        style={{
                          fontSize: "0.7rem",
                          color: "rgba(255,255,255,0.5)",
                          fontWeight: 400,
                        }}
                      >
                        ({ADMIN_GIFT_TYPE_LABELS[gift.giftType]})
                      </span>
                    </span>
                    <span className={styles["giftReason"]}>
                      السبب: {gift.reason}
                    </span>
                    <span className={styles["giftMeta"]}>
                      مُنحت بواسطة {gift.grantedByName ?? "—"} بتاريخ{" "}
                      {adminDate(gift.grantedAt)}
                    </span>
                  </div>

                  <Button
                    variant="danger"
                    size="xs"
                    onClick={() => {
                      setRevokeDialog({
                        isOpen: true,
                        grantId: gift.id,
                        giftName: gift.giftName,
                      });
                    }}
                    aria-label={`سحب هدية ${gift.giftName}`}
                  >
                    <Trash2
                      style={{
                        width: "0.75rem",
                        height: "0.75rem",
                      }}
                    />
                    سحب الهدية
                  </Button>
                </div>
              ))}
              {pagination !== undefined && pagination.totalPages > 1 ? (
                <AdminPagination
                  currentPage={grantPage}
                  totalPages={pagination.totalPages}
                  totalItems={pagination.total}
                  itemsPerPage={grantsPerPage}
                  onPageChange={setGrantPage}
                  itemName="هدية"
                />
              ) : null}
            </div>
          )}
        </div>

        {/* Panel 4: Moderation Notes */}
        <div className={styles["card"]}>
          <div className={styles["cardHeader"]}>
            <h2 className={styles["cardTitle"]}>
              <Shield className={styles["cardIcon"]} />
              سجل الإشراف والملاحظات الإدارية
            </h2>
            <span className={styles["countBadge"]}>
              {String(user.moderationHistoryTotal)}
            </span>
          </div>

          <AdminUserNoteForm
            note={noteDraft}
            onSaved={() => {
              void detail.refetch();
            }}
          />

          {user.moderationNotes.length === 0 ? (
            <p className={styles["emptyState"]}>
              السجل نظيف. لا توجد ملاحظات إشرافية أو بلاغات سابقة ضد هذا الحساب.
            </p>
          ) : (
            <div className={styles["notesTimeline"]}>
              {user.moderationNotes.map((note) => (
                <div key={note.id} className={styles["noteCard"]}>
                  <div className={styles["noteHeader"]}>
                    <span>المسؤول: {note.author}</span>
                    <span>{note.createdAt}</span>
                  </div>
                  <p className={styles["noteContent"]}>{note.content}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {statusConfirmation !== null ? (
        <AdminAccountStatusDialog
          user={{
            id: user.id,
            name: user.name,
            statusVersion: statusConfirmation.version,
          }}
          target={statusConfirmation.target}
          onCancel={() => {
            setStatusConfirmation(null);
          }}
          onConfirmed={() => {
            setNotice({
              type: "success",
              title: "تم تحديث الحساب",
              description: `حساب (${user.name}): ${ADMIN_USER_STATUS_LABELS[statusConfirmation.target]}.`,
            });
            setStatusConfirmation(null);
          }}
        />
      ) : null}

      {/* Revoke Gift Confirm Dialog */}
      <AdminConfirmDialog
        isOpen={revokeDialog.isOpen}
        title="تأكيد سحب الهدية"
        description={`هل أنت متأكد من رغبتك في سحب هدية (${revokeDialog.giftName}) من المستخدم (${user.name})؟ لن يعود بإمكان المستخدم تفعيل هذا الإطار أو الزخرفة.`}
        confirmLabel="تأكيد السحب"
        cancelLabel="إلغاء"
        busy={grants.pending}
        onConfirm={() => {
          void handleConfirmRevoke();
        }}
        onCancel={() => {
          setRevokeDialog({ isOpen: false, grantId: "", giftName: "" });
        }}
      />
    </div>
  );
}
