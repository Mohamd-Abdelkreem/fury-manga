"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { Route } from "next";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Mail,
  MessageSquare,
  Tag,
  User,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/Button/Button";
import { TextAreaInput } from "@/components/ui/FormInput/FormInput";
import { SelectMenu } from "@/components/ui/SelectMenu/SelectMenu";
import { useAdminSupportItem } from "../../hooks/admin-support.hooks";
import { useAdminSupportActions } from "../../hooks/use-admin-contact-actions";
import {
  presentSupportMessage,
  supportAction,
} from "../../model/admin-support";
import { ISSUE_TYPES } from "@/features/support/data/issueTypes";
import { ContractRequestError } from "@/services/api/contract-request";
import { FeatureState } from "@/components/ui/FeatureState/FeatureState";
import { AdminNoticeBanner } from "../AdminNoticeBanner/AdminNoticeBanner";
import type { AdminContactStatus } from "../../types/admin.types";
import { ADMIN_CONTACT_SENDER_LABELS } from "../../types/admin.types";
import { AdminPageHeader } from "../AdminPageHeader/AdminPageHeader";
import styles from "./AdminContactDetail.module.css";

const CATEGORY_LABELS = Object.fromEntries(
  ISSUE_TYPES.map(({ value, label }) => [value, label]),
);

interface AdminContactDetailProps {
  messageId: string;
}

export function AdminContactDetail({ messageId }: AdminContactDetailProps) {
  return <ContactDetailView key={messageId} messageId={messageId} />;
}

function ContactDetailView({ messageId }: AdminContactDetailProps) {
  const detail = useAdminSupportItem(messageId);
  const actions = useAdminSupportActions();
  const record = detail.data;
  const message =
    record === undefined ? undefined : presentSupportMessage(record);
  const [draft, setDraft] = useState<{
    text: string;
    base: { version: number; internalNote: string | null };
  }>();
  const internalNote = draft?.text ?? record?.internalNote ?? "";
  const [savedVersion, setSavedVersion] = useState<number>();
  const [failure, setFailure] = useState(false);
  const [readFailed, setReadFailed] = useState(false);
  const [noteConflict, setNoteConflict] = useState(false);
  const autoRead = useRef(false);
  const { changeStatus, markRead } = actions;
  useEffect(() => {
    if (record === undefined || autoRead.current) return;
    autoRead.current = true;
    if (record.status !== "unread") return;
    void markRead(record.id).catch(() => {
      setReadFailed(true);
    });
  }, [record, markRead]);

  if (detail.isPending)
    return (
      <FeatureState
        kind="loading"
        title="جارٍ تحميل الرسالة"
        message="جارٍ جلب تفاصيل الرسالة."
      />
    );
  if (
    detail.isError &&
    !(
      detail.error instanceof ContractRequestError &&
      detail.error.status === 404
    ) &&
    record === undefined
  )
    return (
      <FeatureState
        kind="error"
        title="تعذر تحميل الرسالة"
        message="أعد المحاولة لعرض الرسالة."
        actionLabel="إعادة المحاولة"
        onRetry={() => {
          void detail.refetch();
        }}
      />
    );

  if (!message || record === undefined) {
    return (
      <div className={styles["container"]}>
        <div className={styles["notFoundCard"]}>
          <AlertCircle size={48} color="var(--primary)" />
          <h2 style={{ fontSize: "1.25rem", color: "#ffffff", margin: 0 }}>
            الرسالة غير موجودة
          </h2>
          <p
            style={{
              fontSize: "0.875rem",
              color: "rgba(255, 255, 255, 0.6)",
              margin: 0,
            }}
          >
            لم نتمكن من العثور على الرسالة المطلوبة، ربما تم حذفها أو أن الرابط
            غير صحيح.
          </p>
          <Link
            href="/admin/contact"
            className={styles["backBtn"]}
            style={{ marginTop: "1rem" }}
          >
            <ArrowRight size={16} />
            <span>العودة لصندوق الرسائل</span>
          </Link>
        </div>
      </div>
    );
  }

  const prevMessage = record.navigation?.previous ?? null;
  const nextMessage = record.navigation?.next ?? null;

  async function handleStatusChange(newStatus: AdminContactStatus) {
    if (record === undefined || actions.pending || newStatus === record.status)
      return;
    if (record.status === "archived" && newStatus !== record.archivedFrom)
      return;
    setFailure(false);
    try {
      await changeStatus(
        record.id,
        {
          action:
            record.status === "archived"
              ? "restore"
              : supportAction(record.status, newStatus),
          expectedVersion: record.version,
        },
        newStatus,
      );
    } catch {
      setFailure(true);
    }
  }

  async function handleSaveNote() {
    if (
      record === undefined ||
      draft === undefined ||
      actions.pending ||
      detail.isError ||
      noteConflict
    )
      return;
    setFailure(false);
    try {
      const saved = await actions.saveNote(record.id, {
        internalNote: draft.text.trim() || null,
        expectedVersion: draft.base.version,
      });
      setDraft(undefined);
      setSavedVersion(saved.version);
    } catch (error) {
      if (
        error instanceof ContractRequestError &&
        error.code === "VERSION_CONFLICT"
      )
        setNoteConflict(true);
      else setFailure(true);
    }
  }

  async function retry() {
    if (actions.pending) return;
    if (readFailed) {
      try {
        await markRead(messageId);
        setReadFailed(false);
      } catch {
        setReadFailed(true);
      }
      return;
    }
    const latest = await detail.refetch();
    if (!latest.isSuccess) return;
    setFailure(false);
    if (noteConflict && latest.data.version === record?.version) {
      setDraft((value) =>
        value === undefined
          ? undefined
          : {
              ...value,
              base: {
                version: latest.data.version,
                internalNote: latest.data.internalNote,
              },
            },
      );
      setNoteConflict(false);
    }
  }

  const replyMailto = record.replyMailto;

  return (
    <div className={styles["container"]}>
      {failure || readFailed || noteConflict || detail.isError ? (
        <AdminNoticeBanner
          title="تعذر تحديث الرسالة"
          description={
            noteConflict
              ? record.internalNote === draft?.base.internalNote
                ? "تغيّرت نسخة الرسالة. راجع أحدث نسخة قبل حفظ الملاحظة."
                : `تغيّرت الملاحظة. النسخة المحفوظة: ${record.internalNote ?? "—"}`
              : "تحقق من الحالة المحفوظة ثم أعد المحاولة."
          }
          actionLabel={
            noteConflict && !readFailed ? "مراجعة أحدث نسخة" : "إعادة المحاولة"
          }
          onAction={() => {
            void retry();
          }}
        />
      ) : null}
      {/* Top Navigation Row */}
      <div className={styles["navRow"]}>
        <Link href="/admin/contact" className={styles["backBtn"]}>
          <ArrowRight size={16} />
          <span>العودة إلى صندوق الرسائل</span>
        </Link>

        <div className={styles["flipNav"]}>
          {prevMessage ? (
            <Link
              href={`/admin/contact/${prevMessage.id}` as Route}
              className={styles["flipBtn"]}
              title={`الرسالة السابقة: ${prevMessage.subject ?? "بلاغ مشكلة"}`}
            >
              <ChevronRight size={16} />
              <span>السابقة</span>
            </Link>
          ) : (
            <span className={cn(styles["flipBtn"], styles["flipBtnDisabled"])}>
              <ChevronRight size={16} />
              <span>السابقة</span>
            </span>
          )}

          {nextMessage ? (
            <Link
              href={`/admin/contact/${nextMessage.id}` as Route}
              className={styles["flipBtn"]}
              title={`الرسالة التالية: ${nextMessage.subject ?? "بلاغ مشكلة"}`}
            >
              <span>التالية</span>
              <ChevronLeft size={16} />
            </Link>
          ) : (
            <span className={cn(styles["flipBtn"], styles["flipBtnDisabled"])}>
              <span>التالية</span>
              <ChevronLeft size={16} />
            </span>
          )}
        </div>
      </div>

      <AdminPageHeader
        breadcrumbs={[
          { label: "لوحة الإدارة", href: "/admin/dashboard" },
          { label: "رسائل التواصل", href: "/admin/contact" },
          { label: `رسالة #${message.id}` },
        ]}
        title="تفاصيل رسالة التواصل"
        description="استعراض المحتوى الكامل، تحديث حالة الرسالة، وكتابة الملاحظات الإدارية الداخلية."
      />

      {/* Main Grid */}
      <div className={styles["contentGrid"]}>
        {/* Main Column */}
        <div className={styles["mainColumn"]}>
          {/* Sender & Metadata Card */}
          <div className={styles["card"]}>
            <div className={styles["senderHeader"]}>
              <div className={styles["avatar"]}>{message.name.charAt(0)}</div>
              <div className={styles["senderMeta"]}>
                <div className={styles["senderName"]}>{message.name}</div>
                <div className={styles["senderEmailRow"]}>
                  <span>البريد الإلكتروني:</span>
                  {replyMailto === null ? (
                    <span>—</span>
                  ) : (
                    <a href={replyMailto} className={styles["senderEmail"]}>
                      {message.email}
                    </a>
                  )}
                </div>
              </div>
            </div>

            <div className={styles["badgeRow"]}>
              <span
                className={cn(
                  styles["typeBadge"],
                  message.senderType === "registered" &&
                    styles["typeBadgeRegistered"],
                )}
              >
                <User size={12} />
                <span>{ADMIN_CONTACT_SENDER_LABELS[message.senderType]}</span>
              </span>

              <span className={styles["typeBadge"]}>
                <Tag size={12} />
                <span>
                  {CATEGORY_LABELS[message.category ?? ""] ?? "رسالة تواصل"}
                </span>
              </span>

              <span className={styles["typeBadge"]}>
                <Clock size={12} />
                <span>{message.createdAt}</span>
              </span>
            </div>
          </div>

          {/* Message Content Card */}
          <div className={styles["card"]}>
            <div className={styles["cardHeader"]}>
              <h2 className={styles["subjectTitle"]}>{message.subject}</h2>
            </div>
            <div className={styles["messageBody"]}>
              {message.message}
              {record.kind === "issue" ? (
                <p dir="ltr">{record.affectedUrl}</p>
              ) : null}
            </div>
          </div>
        </div>

        {/* Sidebar Column */}
        <div className={styles["sidebarColumn"]}>
          {/* Status Control Card */}
          <div className={styles["card"]}>
            <div className={styles["cardTitle"]}>
              <CheckCircle2 size={18} className="text-primary" />
              <span>حالة الرسالة</span>
            </div>

            <SelectMenu
              label="الحالة الحالية:"
              disabled={actions.pending || detail.isError}
              value={message.status}
              onChange={(e) => {
                void handleStatusChange(e.target.value as AdminContactStatus);
              }}
              aria-label="تغيير حالة الرسالة"
            >
              <option
                value="unread"
                disabled={
                  record.status === "archived" &&
                  record.archivedFrom !== "unread"
                }
              >
                غير مقروءة (Unread)
              </option>
              <option
                value="open"
                disabled={
                  record.status === "archived" && record.archivedFrom !== "open"
                }
              >
                قيد المتابعة (Open)
              </option>
              <option
                value="resolved"
                disabled={
                  record.status === "archived" &&
                  record.archivedFrom !== "resolved"
                }
              >
                تمت المعالجة (Resolved)
              </option>
              <option value="archived">مؤرشفة (Archived)</option>
            </SelectMenu>
          </div>

          {/* Internal Notes Card */}
          <div className={styles["card"]}>
            <div className={styles["cardTitle"]}>
              <MessageSquare size={18} className="text-primary" />
              <span>ملاحظات المشرف الداخلية</span>
            </div>

            <p
              style={{
                fontSize: "0.75rem",
                color: "rgba(255, 255, 255, 0.5)",
                margin: 0,
              }}
            >
              هذه الملاحظات سرية وخاصة بفريق الإدارة، ولا تظهر لمرسل الرسالة.
            </p>

            <TextAreaInput
              placeholder="اكتب ملاحظات حول متابعة هذه الرسالة..."
              value={internalNote}
              disabled={actions.pending}
              onChange={(e) => {
                const text = e.target.value;
                setDraft((value) => ({
                  text,
                  base: value?.base ?? {
                    version: record.version,
                    internalNote: record.internalNote,
                  },
                }));
                setSavedVersion(undefined);
              }}
              aria-label="ملاحظات المشرف الداخلية"
            />

            <Button
              variant="secondary"
              size="md"
              fullWidth
              disabled={
                actions.pending ||
                detail.isError ||
                noteConflict ||
                draft === undefined
              }
              onClick={() => {
                void handleSaveNote();
              }}
            >
              {savedVersion === record.version
                ? "تم حفظ الملاحظة"
                : "حفظ الملاحظة"}
            </Button>
          </div>

          {/* Reply Action Card */}
          <div className={styles["card"]}>
            <div className={styles["cardTitle"]}>
              <Mail size={18} className="text-primary" />
              <span>الرد على المرسل</span>
            </div>

            {replyMailto === null ? (
              <p className={styles["replyDisclaimer"]}>
                لا يوجد بريد للمتابعة.
              </p>
            ) : (
              <a
                href={replyMailto}
                className={styles["replyBtn"]}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Mail size={16} />
                <span>الرد عبر البريد الإلكتروني</span>
                <ExternalLink size={14} />
              </a>
            )}

            <div className={styles["replyDisclaimer"]}>
              سيؤدي النقر إلى فتح برنامج البريد الإلكتروني المفضل لديك مع تعبئة
              عنوان المستلم والموضوع تلقائياً.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
