"use client";

import React, { useState } from "react";
import { useSearchParams } from "next/navigation";
import { AlertTriangle, Bell, Gift, Info, Send, Users } from "lucide-react";
import { Button } from "@/components/ui/Button/Button";
import { TextInput } from "@/components/ui/FormInput/FormInput";
import { SelectMenu } from "@/components/ui/SelectMenu/SelectMenu";
import { giftIdSchema, issueGiftGrantInputSchema } from "@fury/contracts";
import {
  useGiftCatalog,
  useGiftDesign,
  useGiftHistory,
} from "../../hooks/admin-gifts.hooks";
import { useGiftGrantActions } from "../../hooks/use-admin-gift-actions";
import { useAdminUser, useAdminUsers } from "../../hooks/admin-users.hooks";
import { useAdminCommand } from "../../hooks/admin-session.hooks";
import { useBulkGiftGrant } from "../../hooks/use-bulk-gift-grant";
import {
  ContractRequestError,
  hasUncertainOutcome,
} from "@/services/api/contract-request";
import { adminGiftsApi } from "../../api/admin-gifts.api";
import { ADMIN_GIFT_TYPE_LABELS } from "../../types/admin.types";
import { AdminConfirmDialog } from "../AdminConfirmDialog/AdminConfirmDialog";
import { AdminNoticeBanner } from "../AdminNoticeBanner/AdminNoticeBanner";
import { AdminGiftGrantHistory } from "./AdminGiftGrantHistory";
import styles from "./AdminGiftGrants.module.css";

function GrantOptionPages({
  pagination,
}: {
  pagination?: { hasPreviousPage: boolean; hasNextPage: boolean } | undefined;
}) {
  return (
    <>
      {pagination?.hasPreviousPage ? (
        <option value="previous-page">الصفحة السابقة</option>
      ) : null}
      {pagination?.hasNextPage ? (
        <option value="next-page">الصفحة التالية</option>
      ) : null}
    </>
  );
}

export function AdminGiftGrants() {
  const searchParams = useSearchParams();
  const initialUserId = searchParams.get("user") || "";
  const initialGiftId = searchParams.get("gift") || "";

  const [giftPage, setGiftPage] = useState(1);
  const [userPage, setUserPage] = useState(1);
  const activeGifts = useGiftCatalog({
    page: giftPage,
    limit: 100,
    status: "active",
  });
  const eligibleUsers = useAdminUsers({
    page: userPage,
    limit: 100,
    role: "user",
    status: "active",
  });
  const [mode, setMode] = useState<"individual" | "bulk">("individual");
  const [giftChoice, setSelectedGiftId] = useState(initialGiftId);
  const [userChoice, setSelectedUserId] = useState(initialUserId);
  const selectedGiftId = giftChoice || activeGifts.data?.items[0]?.id || "";
  const selectedUserId = userChoice || eligibleUsers.data?.items[0]?.id || "";
  const gift = useGiftDesign(giftIdSchema.safeParse(giftChoice).data);
  const user = useAdminUser(giftIdSchema.safeParse(userChoice).data);
  const gifts = [...(activeGifts.data?.items ?? [])];
  if (
    gift.data?.status === "active" &&
    !gifts.some(({ id }) => id === gift.data?.id)
  )
    gifts.push(gift.data);
  const users = [...(eligibleUsers.data?.items ?? [])];
  if (
    user.data?.status === "active" &&
    user.data.role === "user" &&
    !users.some(({ id }) => id === user.data?.id)
  )
    users.push(user.data);
  const selectedGift = gifts.find(({ id }) => id === selectedGiftId);
  const selectedUser = users.find(({ id }) => id === selectedUserId);
  const ownership = useGiftHistory(
    {
      userId: selectedUser?.id,
      giftId: selectedGift?.id,
      status: "active",
      page: 1,
      limit: 1,
    },
    mode === "individual" &&
      selectedGift !== undefined &&
      selectedUser !== undefined,
  );
  const activeGrant = ownership.data?.items[0];
  const alreadyOwns = activeGrant !== undefined;
  const grant = useGiftGrantActions();
  const needsIndividualRecovery =
    grant.recovery !== undefined &&
    grant.recovery.userId === selectedUser?.id &&
    grant.recovery.giftId === selectedGift?.id;
  const individualBlocked = alreadyOwns && !needsIndividualRecovery;
  const bulk = useBulkGiftGrant();
  const previewRequest =
    useAdminCommand<Awaited<ReturnType<typeof adminGiftsApi.preview>>>();

  // Form inputs
  const [reason, setReason] = useState<string>(
    "تكريم مساهمة وتفاعل مميز في مجتمع Fury",
  );
  const [notifTitle, setNotifTitle] = useState<string>(
    selectedGift
      ? `تهانينا! حصلت على ${selectedGift.name}`
      : "تهانينا! حصلت على هدية جديدة",
  );
  const [notifBody, setNotifBody] = useState<string>(
    selectedGift
      ? `يسر إدارة Fury منحك هدية "${selectedGift.name}" تقديراً لمشاركاتك وتفاعلك الراقي مع المنصة.`
      : "يسر إدارة Fury منحك هدية تقديرية لحسابك.",
  );

  const [notice, setNotice] = useState<{
    type: "success" | "warning" | "info";
    title: string;
    description: string;
  } | null>(null);

  const [bulkConfirmOpen, setBulkConfirmOpen] = useState(false);
  const [dismissedOperation, setDismissedOperation] = useState<string>();
  const [reviewMessage, setReviewMessage] = useState<string>();
  const [preview, setPreview] =
    useState<Awaited<ReturnType<typeof adminGiftsApi.preview>>>();
  const bulkStats =
    preview?.confirmation.giftId === selectedGiftId ? preview : undefined;
  const progress = bulk.progress;
  const reviewing =
    bulkConfirmOpen ||
    (progress?.state === "pending" &&
      progress.operationId !== dismissedOperation);
  const busy = bulk.commandPending || previewRequest.pending;

  async function previewGift(id: string) {
    if (!id) return;
    try {
      setPreview(await previewRequest.run(() => adminGiftsApi.preview(id)));
    } catch {
      setNotice({
        type: "warning",
        title: "تعذر عرض المعاينة",
        description: "أعد المحاولة لحساب المستلمين المؤهلين.",
      });
    }
  }

  const handleGiftChange = (id: string) => {
    if (id === "next-page" || id === "previous-page") {
      setSelectedGiftId(selectedGiftId);
      setGiftPage((page) => page + (id === "next-page" ? 1 : -1));
      return;
    }
    setSelectedGiftId(id);
    const nextGift = gifts.find((item) => item.id === id);
    if (nextGift) {
      setNotifTitle(`تهانينا! حصلت على ${nextGift.name}`);
      setNotifBody(
        `يسر إدارة Fury منحك هدية "${nextGift.name}" تقديراً لمشاركاتك وتفاعلك الراقي مع المنصة.`,
      );
    }
    if (mode === "bulk") void previewGift(id);
  };

  function handleUserChange(id: string) {
    if (id === "next-page" || id === "previous-page") {
      setSelectedUserId(selectedUserId);
      setUserPage((page) => page + (id === "next-page" ? 1 : -1));
      return;
    }
    setSelectedUserId(id);
  }

  async function handleIndividualGrant(event: React.SyntheticEvent) {
    event.preventDefault();
    if (
      !selectedGift ||
      !selectedUser ||
      grant.pending ||
      !ownership.isSuccess ||
      individualBlocked
    )
      return;
    const parsed = issueGiftGrantInputSchema.safeParse({
      giftId: selectedGift.id,
      userId: selectedUser.id,
      reason: reason.trim() || "هدية تقديرية من الإدارة",
      notificationTitle: notifTitle.trim() || undefined,
      notificationBody: notifBody.trim() || undefined,
    });
    if (!parsed.success) {
      setNotice({
        type: "warning",
        title: "تعذر المنح",
        description: "راجع سبب المنح ونص الإشعار قبل التأكيد.",
      });
      return;
    }
    try {
      const { receipt, outcome } = await grant.issue(parsed.data);
      setNotice({
        type: outcome === "confirmed" ? "success" : "info",
        title:
          outcome === "confirmed"
            ? "تم تأكيد المنح"
            : receipt.revokedAt === null
              ? "الهدية موجودة بالفعل"
              : "تم تأكيد نتيجة المنح السابق",
        description:
          receipt.revokedAt === null
            ? `الهدية "${selectedGift.name}" ضمن هدايا (${selectedUser.name}).`
            : `المنح السابق للهدية "${selectedGift.name}" مسحوب في السجل.`,
      });
    } catch (error) {
      const code =
        error instanceof ContractRequestError ? error.code : undefined;
      setNotice({
        type: "warning",
        title: "تعذر تأكيد المنح",
        description:
          code === "PENDING_RECOVERY"
            ? "أعد محاولة المنح السابق للمستخدم والهدية نفسيهما أولًا."
            : code === "GIFT_INELIGIBLE"
              ? "الهدية أو المستلم غير مؤهل الآن. اختر من الخيارات المتاحة."
              : "أعد المحاولة للتحقق من نتيجة المنح.",
      });
    }
  }

  async function handleConfirmBulkGrant() {
    if (busy || (bulkStats === undefined && progress?.state !== "pending"))
      return;
    setReviewMessage(undefined);
    try {
      const result =
        progress?.state === "pending"
          ? await bulk.resume(progress.operationId)
          : bulkStats === undefined
            ? undefined
            : await bulk.confirm(bulkStats, {
                reason: reason.trim() || "منح جماعي لجميع المستخدمين المؤهلين",
                notificationTitle: notifTitle.trim() || undefined,
                notificationBody: notifBody.trim() || undefined,
              });
      if (result?.state === "changed") {
        setPreview(result.preview);
        setReviewMessage(
          "تغيّرت قائمة المؤهلين. راجع العدد الجديد وأكّد المعاينة مجددًا.",
        );
      } else if (result?.state === "completed") {
        setBulkConfirmOpen(false);
        setPreview(undefined);
        if (selectedGiftId) void previewGift(selectedGiftId);
      }
    } catch (error) {
      const ineligible =
        progress?.state !== "pending" &&
        error instanceof ContractRequestError &&
        error.code === "GIFT_INELIGIBLE";
      const closed =
        error instanceof ContractRequestError &&
        error.code === "GIFT_CONFIRMATION_CLOSED";
      if (ineligible || closed) setPreview(undefined);
      setReviewMessage(
        ineligible
          ? "لم يبدأ المنح. اختر هدية مؤهلة واعرض معاينة جديدة."
          : closed
            ? "لم تبدأ عملية المنح السابقة. يمكنك عرض معاينة جديدة وتأكيدها."
            : hasUncertainOutcome(error) || bulk.recoveryRequired
              ? "تعذر تأكيد النتيجة. أعد المحاولة للتحقق من العملية نفسها."
              : "تعذر تأكيد المنح. راجع المعاينة والحقول ثم أعد المحاولة.",
      );
    }
  }

  return (
    <div className={styles["container"]}>
      {progress?.state === "completed" ? (
        <AdminNoticeBanner
          title="اكتمل المنح الجماعي"
          description={`مُنحت الهدية لـ ${String(progress.grantedCount)} مستخدم. تم تخطي ${String(progress.skippedCount + progress.alreadyOwnedCount)}.`}
          variant="success"
        />
      ) : progress?.state === "pending" && !reviewing ? (
        <AdminNoticeBanner
          title="المنح الجماعي قيد التنفيذ"
          description="تابع العملية المحفوظة من حيث توقفت."
          actionLabel="متابعة"
          onAction={() => {
            setBulkConfirmOpen(true);
          }}
        />
      ) : bulk.receiptError && !bulkConfirmOpen ? (
        <AdminNoticeBanner
          title="تعذر استرداد العملية"
          description="أعد المحاولة لاسترداد العملية المحفوظة قبل بدء منح جماعي جديد."
          actionLabel="إعادة المحاولة"
          onAction={() => {
            void bulk.retryReceipt();
          }}
          variant="warning"
        />
      ) : bulk.notStarted && !bulkConfirmOpen ? (
        <AdminNoticeBanner
          title="لم تبدأ عملية المنح السابقة"
          description="يمكنك عرض معاينة جديدة وتأكيدها."
        />
      ) : null}
      {activeGifts.isError || eligibleUsers.isError || ownership.isError ? (
        <AdminNoticeBanner
          title="تعذر تحميل خيارات المنح"
          description="أعد المحاولة لعرض الهدايا والمستلمين."
          actionLabel="إعادة المحاولة"
          onAction={() => {
            if (activeGifts.isError) void activeGifts.refetch();
            if (eligibleUsers.isError) void eligibleUsers.refetch();
            if (ownership.isError) void ownership.refetch();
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

      {/* Grant Action Card */}
      <div className={styles["grantCard"]}>
        <div className={styles["tabsRow"]}>
          <Button
            variant={mode === "individual" ? "subtle" : "ghost"}
            size="md"
            active={mode === "individual"}
            onClick={() => {
              setMode("individual");
            }}
          >
            <Gift style={{ width: "1rem", height: "1rem" }} />
            منح فردي لمستخدم محدد
          </Button>
          <Button
            variant={mode === "bulk" ? "subtle" : "ghost"}
            size="md"
            active={mode === "bulk"}
            onClick={() => {
              setMode("bulk");
              void previewGift(selectedGiftId);
            }}
          >
            <Users style={{ width: "1rem", height: "1rem" }} />
            منح جماعي عام
          </Button>
        </div>

        {mode === "individual" ? (
          <form
            onSubmit={(event) => {
              void handleIndividualGrant(event);
            }}
            className={styles["formGrid"]}
          >
            <div className={styles["formGrid2"]}>
              <SelectMenu
                id="select-gift"
                label="اختر الهدية المراد منحها"
                requiredMark
                value={selectedGiftId}
                onChange={(e) => {
                  handleGiftChange(e.target.value);
                }}
              >
                {gifts.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name} ({ADMIN_GIFT_TYPE_LABELS[g.type]})
                  </option>
                ))}
                <GrantOptionPages pagination={activeGifts.data?.pagination} />
              </SelectMenu>

              <SelectMenu
                id="select-user"
                label="المستخدم المستلم"
                requiredMark
                value={selectedUserId}
                onChange={(e) => {
                  handleUserChange(e.target.value);
                }}
              >
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.email})
                  </option>
                ))}
                <GrantOptionPages pagination={eligibleUsers.data?.pagination} />
              </SelectMenu>
            </div>

            {/* Duplicate Prevention Warning */}
            {alreadyOwns && (
              <div className={styles["warningBox"]}>
                <AlertTriangle
                  style={{ width: "1.25rem", height: "1.25rem", flexShrink: 0 }}
                />
                <span>
                  <strong>تنبيه:</strong> المستخدم ({selectedUser?.name}) يمتلك
                  هدية «{selectedGift?.name}» مسبقاً في حسابه. لا يمكن منح
                  الهدية مرتين لنفس المستخدم منعاً للتكرار.
                </span>
              </div>
            )}

            <TextInput
              id="grant-reason"
              type="text"
              label="سبب المنح (لأغراض التوثيق الإداري)"
              requiredMark
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
              }}
              placeholder="مثال: تكريم القارئ الأكثر تفاعلاً في الشهر"
            />

            {/* In-app Notification Customization */}
            <div className={styles["formGrid2"]}>
              <TextInput
                id="notif-title"
                type="text"
                label="عنوان الإشعار داخل التطبيق"
                requiredMark
                value={notifTitle}
                onChange={(e) => {
                  setNotifTitle(e.target.value);
                }}
              />

              <TextInput
                id="notif-body"
                type="text"
                label="نص الإشعار المرسل للمستخدم"
                requiredMark
                value={notifBody}
                onChange={(e) => {
                  setNotifBody(e.target.value);
                }}
              />
            </div>

            {/* Notification Live Preview Card */}
            <div className={styles["notifPreviewBox"]}>
              <div className={styles["notifPreviewHeader"]}>
                <span className={styles["notifPreviewTitle"]}>
                  <Bell
                    style={{
                      width: "1rem",
                      height: "1rem",
                      color: "var(--primary)",
                    }}
                  />
                  معاينة الإشعار في مركز تنبيهات القارئ:
                </span>
                <span
                  style={{ fontSize: "0.7rem", color: "rgba(255,255,255,0.4)" }}
                >
                  الآن • Fury
                </span>
              </div>
              <h4
                style={{
                  margin: "0 0 0.25rem",
                  color: "#ffffff",
                  fontSize: "0.875rem",
                  fontWeight: 700,
                }}
              >
                {notifTitle}
              </h4>
              <p className={styles["notifPreviewBody"]}>{notifBody}</p>
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end" }}>
              <Button
                type="submit"
                variant="primary"
                size="md"
                disabled={
                  grant.pending ||
                  !ownership.isSuccess ||
                  individualBlocked ||
                  !selectedGift ||
                  !selectedUser
                }
              >
                <Send style={{ width: "1rem", height: "1rem" }} />
                تأكيد ومنح الهدية
              </Button>
            </div>
          </form>
        ) : (
          /* Bulk Grant Mode */
          <div className={styles["formGrid"]}>
            <SelectMenu
              id="bulk-gift"
              label="اختر الهدية المراد منحها للجميع"
              requiredMark
              value={selectedGiftId}
              onChange={(e) => {
                handleGiftChange(e.target.value);
              }}
            >
              {gifts.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name} ({ADMIN_GIFT_TYPE_LABELS[g.type]})
                </option>
              ))}
              <GrantOptionPages pagination={activeGifts.data?.pagination} />
            </SelectMenu>

            {/* Real-time breakdown card */}
            <div className={styles["calcCard"]}>
              <div
                style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}
              >
                <Info
                  style={{
                    width: "1.125rem",
                    height: "1.125rem",
                    color: "var(--primary)",
                  }}
                />
                <h3
                  style={{
                    margin: 0,
                    fontSize: "0.9375rem",
                    fontWeight: 750,
                    color: "#fff",
                  }}
                >
                  حسابات المستلمين المؤهلين
                </h3>
              </div>

              <div className={styles["calcGrid"]}>
                <div className={styles["calcItem"]}>
                  <span className={styles["calcValue"]}>
                    {String(bulkStats?.totalUsers ?? "—")}
                  </span>
                  <span className={styles["calcLabel"]}>إجمالي المسجلين</span>
                </div>
                <div className={styles["calcItem"]}>
                  <span
                    className={styles["calcValue"]}
                    style={{ color: "#f87171" }}
                  >
                    {bulkStats === undefined
                      ? "—"
                      : `-${String(bulkStats.excludedCount)}`}
                  </span>
                  <span className={styles["calcLabel"]}>
                    مستبعدون (موقوف/إدارة)
                  </span>
                </div>
                <div className={styles["calcItem"]}>
                  <span
                    className={styles["calcValue"]}
                    style={{ color: "#ffb300" }}
                  >
                    {bulkStats === undefined
                      ? "—"
                      : `-${String(bulkStats.alreadyOwnedCount)}`}
                  </span>
                  <span className={styles["calcLabel"]}>يمتلكونها مسبقاً</span>
                </div>
                <div
                  className={styles["calcItem"]}
                  style={{
                    border: "1px solid var(--primary)",
                    background: "rgba(255, 71, 71, 0.08)",
                  }}
                >
                  <span
                    className={styles["calcValue"]}
                    style={{ color: "var(--primary)" }}
                  >
                    {String(bulkStats?.eligibleCount ?? "—")}
                  </span>
                  <span
                    className={styles["calcLabel"]}
                    style={{ color: "#ffffff", fontWeight: 700 }}
                  >
                    العدد النهائي للمستلمين
                  </span>
                </div>
              </div>
            </div>

            <TextInput
              id="bulk-reason"
              type="text"
              label="سبب المنح الجماعي"
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
              }}
              placeholder="مثال: احتفال بمرور عام على المنصة أو فعالية الصيف"
            />

            {/* Notification Live Preview Card */}
            <div className={styles["notifPreviewBox"]}>
              <div className={styles["notifPreviewHeader"]}>
                <span className={styles["notifPreviewTitle"]}>
                  <Bell
                    style={{
                      width: "1rem",
                      height: "1rem",
                      color: "var(--primary)",
                    }}
                  />
                  معاينة إشعار المنح الجماعي:
                </span>
                <span
                  style={{ fontSize: "0.7rem", color: "rgba(255,255,255,0.4)" }}
                >
                  إشعار عام لجميع المؤهلين
                </span>
              </div>
              <h4
                style={{
                  margin: "0 0 0.25rem",
                  color: "#ffffff",
                  fontSize: "0.875rem",
                  fontWeight: 700,
                }}
              >
                {notifTitle}
              </h4>
              <p className={styles["notifPreviewBody"]}>{notifBody}</p>
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end" }}>
              <Button
                variant="primary"
                size="md"
                onClick={() => {
                  if (bulk.blocksNewConfirmation) return;
                  if (bulkStats === undefined) void previewGift(selectedGiftId);
                  else setBulkConfirmOpen(true);
                }}
                disabled={
                  busy ||
                  bulk.blocksNewConfirmation ||
                  bulkStats?.eligibleCount === 0 ||
                  !selectedGift
                }
              >
                <Users style={{ width: "1rem", height: "1rem" }} />
                بدء المنح الجماعي ({String(
                  bulkStats?.eligibleCount ?? "—",
                )}{" "}
                مستخدم)
              </Button>
            </div>
          </div>
        )}
      </div>

      <AdminGiftGrantHistory
        giftId={giftIdSchema.safeParse(initialGiftId).data}
        userId={giftIdSchema.safeParse(initialUserId).data}
      />

      {/* Bulk Grant Confirmation Dialog */}
      <AdminConfirmDialog
        isOpen={reviewing}
        title="تأكيد المنح الجماعي للهدايا"
        description={
          reviewMessage ??
          (progress?.state === "pending"
            ? `حُفظت العملية. مُنحت الهدية حتى الآن لـ ${String(progress.grantedCount)} مستخدم. أكّد لمتابعة العملية نفسها.`
            : `هل تريد منح هدية "${selectedGift?.name ?? ""}" لعدد (${String(bulkStats?.eligibleCount ?? "—")}) مستخدم وإرسال إشعارات لهم؟`)
        }
        confirmLabel="تأكيد المنح للجميع"
        cancelLabel="إلغاء"
        busy={bulk.commandPending}
        cancelDisabled={bulk.recoveryRequired}
        {...(bulkStats !== undefined || progress?.state === "pending"
          ? {
              onConfirm: () => {
                void handleConfirmBulkGrant();
              },
            }
          : {})}
        onCancel={() => {
          setBulkConfirmOpen(false);
          setDismissedOperation(progress?.operationId);
          setReviewMessage(undefined);
        }}
      />
    </div>
  );
}
