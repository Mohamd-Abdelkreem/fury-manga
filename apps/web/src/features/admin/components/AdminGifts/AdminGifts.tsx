"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import type { Route } from "next";
import {
  Award,
  Edit,
  Eye,
  Gift,
  MessageSquare,
  Plus,
  Power,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/Button/Button";
import { SearchBar } from "@/components/ui/SearchBar/SearchBar";
import { SelectMenu } from "@/components/ui/SelectMenu/SelectMenu";
import {
  giftTypeSchema,
  giftStatusSchema,
  type GiftDesignDto,
} from "@fury/contracts";
import {
  useGiftLifecycle,
  usePagedGiftCatalog,
} from "../../hooks/admin-gifts.hooks";
import { markerColor } from "../../model/admin-gifts";
import { adminDate } from "../../model/admin-overview";
import { GiftArtwork } from "./GiftArtwork";
import {
  ADMIN_GIFT_STATUS_LABELS,
  ADMIN_GIFT_TYPE_LABELS,
} from "../../types/admin.types";
import { AdminNoticeBanner } from "../AdminNoticeBanner/AdminNoticeBanner";
import { AdminStatCard } from "../AdminStatCard/AdminStatCard";
import { AdminGiftDialog } from "./AdminGiftDialog";
import { AdminGiftPreviewModal } from "./AdminGiftPreviewModal";
import styles from "./AdminGifts.module.css";

export function AdminGifts() {
  const lifecycle = useGiftLifecycle();

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const [dialogState, setDialogState] = useState<{
    isOpen: boolean;
    giftId?: string | undefined;
  }>({
    isOpen: false,
    giftId: undefined,
  });

  const [previewGift, setPreviewGift] = useState<GiftDesignDto | null>(null);

  const [notice, setNotice] = useState<{
    type: "success" | "warning" | "info";
    title: string;
    description: string;
  } | null>(null);

  const catalog = usePagedGiftCatalog({
    limit: 24,
    search: search.trim().slice(0, 100),
    type: giftTypeSchema.safeParse(typeFilter).data,
    status: giftStatusSchema.safeParse(statusFilter).data,
  });
  const counts = catalog.data?.pages[0]?.counts;
  const filteredGifts = catalog.data?.pages.flatMap((page) => page.items) ?? [];
  const end = useRef<HTMLDivElement>(null);
  const {
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
  } = catalog;
  useEffect(() => {
    if (
      end.current === null ||
      !hasNextPage ||
      isFetchingNextPage ||
      isFetchNextPageError ||
      typeof IntersectionObserver === "undefined"
    )
      return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) void fetchNextPage();
    });
    observer.observe(end.current);
    return () => {
      observer.disconnect();
    };
  }, [
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
    filteredGifts.length,
  ]);

  function handleSaved(gift: GiftDesignDto) {
    setNotice({
      type: "success",
      title: "تم حفظ التصميم",
      description: `حُفظ تصميم الهدية (${gift.name}).`,
    });
  }

  async function handleToggleStatus(gift: GiftDesignDto) {
    try {
      const saved = await lifecycle.change(gift);
      setNotice({
        type: "info",
        title: "تغيير حالة الهدية",
        description: `حالة (${saved.name}) الآن: ${ADMIN_GIFT_STATUS_LABELS[saved.status]}.`,
      });
    } catch {
      setNotice({
        type: "warning",
        title: "تعذر تغيير حالة الهدية",
        description: "أعد المحاولة بعد التحقق من الحالة المحفوظة.",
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

      {/* Metrics Row */}
      <div className={styles["metricsGrid"]}>
        <AdminStatCard
          title="إجمالي التصاميم"
          value={
            counts === undefined ? "—" : counts.frames + counts.decorations
          }
          icon={Gift}
          description="تصاميم الهدايا المسجلة بالنظام"
        />
        <AdminStatCard
          title="إطارات الصور الشخصية"
          value={counts?.frames ?? "—"}
          icon={Award}
          description="إطارات دائرية مميزة لصور الأعضاء"
        />
        <AdminStatCard
          title="زخارف التعليقات"
          value={counts?.decorations ?? "—"}
          icon={MessageSquare}
          description="حواف وهوامش مضيئة لصندوق التعليق"
        />
        <AdminStatCard
          title="إجمالي المستلمين"
          value={counts?.activeGrants ?? "—"}
          icon={Users}
          description="إجمالي المنح النشطة للمستخدمين"
          action={{
            label: "سجل المنح",
            href: "/admin/gifts/grants",
          }}
        />
      </div>

      {/* Controls Bar */}
      <div className={styles["controlsCard"]}>
        <SearchBar
          type="text"
          containerClassName={styles["searchField"]}
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
          }}
          placeholder="البحث باسم الهدية أو الوصف..."
          aria-label="البحث عن هدية"
        />

        <div className={styles["filtersRow"]}>
          <SelectMenu
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
            }}
            aria-label="تصفية حسب نوع الهدية"
          >
            <option value="all">كل الأنواع</option>
            <option value="avatar_frame">إطارات صور شخصية</option>
            <option value="comment_decoration">زخارف تعليقات</option>
          </SelectMenu>

          <SelectMenu
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
            }}
            aria-label="تصفية حسب الحالة"
          >
            <option value="all">كل الحالات</option>
            <option value="active">نشطة</option>
            <option value="disabled">معطلة</option>
            <option value="archived">مؤرشفة</option>
          </SelectMenu>

          <Button
            variant="primary"
            size="md"
            onClick={() => {
              setDialogState({ isOpen: true });
            }}
          >
            <Plus style={{ width: "1rem", height: "1rem" }} />
            إضافة تصميم جديد
          </Button>
        </div>
      </div>

      {/* Gifts Grid */}
      {catalog.isError && filteredGifts.length === 0 ? (
        <AdminNoticeBanner
          title="تعذر تحميل التصاميم"
          description="أعد المحاولة لعرض التصاميم."
          actionLabel="إعادة المحاولة"
          onAction={() => {
            void catalog.refetch();
          }}
        />
      ) : catalog.isPending ? (
        <p role="status">جارٍ تحميل التصاميم…</p>
      ) : filteredGifts.length === 0 ? (
        <div
          className={styles["controlsCard"]}
          style={{ textAlign: "center", padding: "3rem" }}
        >
          <Gift className={styles["emptyIcon"]} style={{ margin: "0 auto" }} />
          <h3 className={styles["emptyTitle"]}>لا توجد تصاميم مطابقة</h3>
          <p className={styles["emptyText"]}>
            لم نتمكن من العثور على تصاميم هدايا تطابق خيارات البحث والتصفية.
          </p>
        </div>
      ) : (
        <div className={styles["giftsGrid"]}>
          {filteredGifts.map((g, index) => {
            const isActive = g.status === "active";

            return (
              <div
                key={g.id}
                ref={index === filteredGifts.length - 1 ? end : undefined}
                className={styles["giftCard"]}
              >
                {/* Visual Representation Header */}
                <div className={styles["giftVisualPreview"]}>
                  {g.type === "avatar_frame" ? (
                    <div
                      className={styles["avatarFrameCircle"]}
                      style={{
                        border: `3px solid ${markerColor(g)}`,
                        boxShadow: `0 0 20px ${markerColor(g)}40`,
                      }}
                    >
                      <div
                        style={{
                          width: "60px",
                          height: "60px",
                          borderRadius: "9999px",
                          overflow: "hidden",
                          position: "relative",
                        }}
                      >
                        <Image
                          src="/anime/341452.jpg"
                          alt={g.name}
                          fill
                          sizes="60px"
                          style={{ objectFit: "cover" }}
                          unoptimized
                        />
                      </div>
                      <GiftArtwork gift={g} purpose="thumbnail" />
                    </div>
                  ) : (
                    <div
                      className={styles["commentDecorationMock"]}
                      style={{
                        position: "relative",
                        borderRight: `3px solid ${markerColor(g)}`,
                        boxShadow: `inset 0 0 8px ${markerColor(g)}15`,
                      }}
                    >
                      <span
                        style={{
                          fontWeight: 700,
                          color: "#ffffff",
                          fontSize: "0.75rem",
                        }}
                      >
                        قارئ متميز
                      </span>
                      <span
                        style={{
                          color: "rgba(255,255,255,0.5)",
                          fontSize: "0.7rem",
                        }}
                      >
                        نموذج نص التعليق مع زخرفة {g.name}...
                      </span>
                      <GiftArtwork gift={g} purpose="thumbnail" />
                    </div>
                  )}
                </div>

                {/* Body */}
                <div className={styles["giftCardBody"]}>
                  <div className={styles["giftHeaderRow"]}>
                    <h3 className={styles["giftName"]}>{g.name}</h3>
                    <span
                      style={{
                        fontSize: "0.7rem",
                        padding: "0.15rem 0.5rem",
                        borderRadius: "9999px",
                        background:
                          g.status === "active"
                            ? "rgba(34, 197, 94, 0.15)"
                            : g.status === "disabled"
                              ? "rgba(239, 68, 68, 0.15)"
                              : "rgba(255, 255, 255, 0.06)",
                        color:
                          g.status === "active"
                            ? "#4ade80"
                            : g.status === "disabled"
                              ? "#f87171"
                              : "rgba(255, 255, 255, 0.6)",
                        fontWeight: 700,
                        border: "1px solid rgba(255, 255, 255, 0.08)",
                      }}
                    >
                      {ADMIN_GIFT_STATUS_LABELS[g.status]}
                    </span>
                  </div>

                  <p className={styles["giftDesc"]}>{g.description}</p>

                  <div className={styles["giftMetaList"]}>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                      }}
                    >
                      <span>النوع:</span>
                      <span style={{ color: "#ffffff", fontWeight: 700 }}>
                        {ADMIN_GIFT_TYPE_LABELS[g.type]}
                      </span>
                    </div>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                      }}
                    >
                      <span>المستلمون:</span>
                      <span
                        style={{ color: "var(--primary)", fontWeight: 750 }}
                      >
                        {String(g.recipientCount)} مستخدم
                      </span>
                    </div>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                      }}
                    >
                      <span>تاريخ الإضافة:</span>
                      <span>{adminDate(g.createdAt)}</span>
                    </div>
                  </div>
                </div>

                {/* Footer Actions */}
                <div className={styles["giftCardFooter"]}>
                  <div className={styles["giftActionsGroup"]}>
                    <Button
                      variant="secondary"
                      size="iconSm"
                      onClick={() => {
                        setPreviewGift(g);
                      }}
                      title="معاينة حية للمظهر"
                      aria-label={`معاينة ${g.name}`}
                    >
                      <Eye style={{ width: "0.875rem", height: "0.875rem" }} />
                    </Button>

                    <Button
                      variant="secondary"
                      size="iconSm"
                      onClick={() => {
                        setDialogState({ isOpen: true, giftId: g.id });
                      }}
                      title="تعديل بيانات التصميم"
                      aria-label={`تعديل ${g.name}`}
                    >
                      <Edit style={{ width: "0.875rem", height: "0.875rem" }} />
                    </Button>

                    <Button
                      variant="secondary"
                      size="iconSm"
                      onClick={() => {
                        void handleToggleStatus(g);
                      }}
                      disabled={lifecycle.pending || g.status === "archived"}
                      title={isActive ? "تعطيل التصميم" : "تفعيل التصميم"}
                      aria-label={`تغيير حالة ${g.name}`}
                    >
                      <Power
                        style={{
                          width: "0.875rem",
                          height: "0.875rem",
                          color: isActive ? "#4ade80" : "#ef4444",
                        }}
                      />
                    </Button>
                  </div>

                  <Link
                    href={`/admin/gifts/grants?gift=${g.id}` as Route}
                    className={styles["grantBtn"]}
                    title="منح هذه الهدية للمستخدمين"
                  >
                    <Gift style={{ width: "0.75rem", height: "0.75rem" }} />
                    منح للمستخدمين
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {catalog.isFetchNextPageError ? (
        <AdminNoticeBanner
          title="تعذر تحميل بقية التصاميم"
          description="أعد المحاولة لمتابعة القائمة."
          actionLabel="إعادة المحاولة"
          onAction={() => {
            void catalog.fetchNextPage();
          }}
        />
      ) : null}
      {/* Dialog for Create / Edit */}
      <AdminGiftDialog
        isOpen={dialogState.isOpen}
        giftId={dialogState.giftId}
        onClose={() => {
          setDialogState({ isOpen: false });
        }}
        onSaved={handleSaved}
      />

      {/* Live Preview Modal */}
      <AdminGiftPreviewModal
        isOpen={previewGift !== null}
        gift={previewGift ?? undefined}
        onClose={() => {
          setPreviewGift(null);
        }}
      />
    </div>
  );
}
