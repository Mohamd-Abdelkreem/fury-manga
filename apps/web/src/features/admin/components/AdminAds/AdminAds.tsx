"use client";

import { Eye, Megaphone, Monitor, Power, ShieldCheck } from "lucide-react";
import { useState } from "react";
import type { UpdateAdvertisingSettingsInput } from "@fury/contracts";

import { Button } from "@/components/ui/Button/Button";
import { AdvertisementSlot } from "@/features/advertising/components/AdvertisementSlot/AdvertisementSlot";
import {
  ADVERTISEMENT_PLACEMENTS,
  ADVERTISEMENT_PROVIDER,
} from "@/features/advertising/model/advertising";
import { useAdminData } from "../../context/admin-context";
import { ADMIN_AD_PLACEMENTS } from "../../data/admin-ad-placements";
import { useAdminAdActions } from "../../hooks/use-admin-ad-actions";
import { adminDate } from "../../model/admin-overview";
import {
  ADMIN_AD_PLACEMENT_LABELS,
  type AdminAdPlacementType,
} from "../../types/admin.types";
import { AdminConfirmDialog } from "../AdminConfirmDialog/AdminConfirmDialog";
import { AdminNoticeBanner } from "../AdminNoticeBanner/AdminNoticeBanner";
import { AdminPageHeader } from "../AdminPageHeader/AdminPageHeader";
import { AdminAdBlockPreviewModal } from "./AdminAdBlockPreviewModal";
import styles from "./AdminAds.module.css";

const saveNotices = {
  saved: {
    variant: "success",
    title: "تم حفظ إعدادات الإعلانات",
    description: "تم تحديث الحالة المحفوظة على الخادم.",
  },
  stale: {
    variant: "warning",
    title: "تغيّرت إعدادات الإعلانات",
    description: "راجع الحالة المحدّثة قبل إعادة المحاولة.",
  },
  failed: {
    variant: "warning",
    title: "تعذر تأكيد حفظ إعدادات الإعلانات",
    description: "حدّث الحالة المحفوظة قبل إعادة المحاولة.",
  },
} as const;

export function AdminAds() {
  const { catalogPreviewEnabled, toggleCatalogPreview } = useAdminData();
  const { query, pending, saveSettings } = useAdminAdActions();
  const settings = query.data;
  const canSave =
    settings !== undefined && !query.isError && !query.isFetching && !pending;
  const [globalChange, setGlobalChange] =
    useState<UpdateAdvertisingSettingsInput | null>(null);
  const [notice, setNotice] = useState<keyof typeof saveNotices | null>(null);
  const [previewPlacement, setPreviewPlacement] =
    useState<AdminAdPlacementType | null>(null);
  const [adBlockPreviewOpen, setAdBlockPreviewOpen] = useState(false);

  async function saveAdSetting(input: UpdateAdvertisingSettingsInput) {
    setNotice(null);
    const outcome = await saveSettings(input);
    setNotice(outcome);
  }

  function refreshSettings() {
    setNotice(null);
    void query.refetch();
  }

  function dismissNotice() {
    setNotice(null);
  }

  return (
    <div className={styles["page"]}>
      <AdminPageHeader
        breadcrumbs={[
          { label: "لوحة الإدارة", href: "/admin/dashboard" },
          { label: "إعدادات الإعلانات" },
        ]}
        title="إعدادات الإعلانات"
        description="تُحفظ حالة الإعلانات العامة وموضع الصفحة الرئيسية. العرض الفعلي بانتظار ربط المزود."
      />

      {notice !== null ? (
        <AdminNoticeBanner
          {...saveNotices[notice]}
          {...(notice === "saved"
            ? { onDismiss: dismissNotice }
            : { actionLabel: "تحديث الحالة", onAction: refreshSettings })}
        />
      ) : null}
      {query.isError && (notice === null || notice === "saved") ? (
        <AdminNoticeBanner
          title="تعذر تحميل إعدادات الإعلانات"
          description="أعد المحاولة لعرض الحالة المحفوظة وتعديلها."
          actionLabel="إعادة المحاولة"
          onAction={refreshSettings}
        />
      ) : null}

      <section className={styles["statusCard"]}>
        <div className={styles["statusIcon"]}>
          <Power aria-hidden="true" />
        </div>
        <div>
          <h2>حالة الإعلانات العامة</h2>
          <p>
            {settings === undefined
              ? query.isError
                ? "الحالة المحفوظة غير متاحة."
                : "جارٍ تحميل الحالة المحفوظة…"
              : settings.globalEnabled
                ? "مفعّلة في الإعدادات المحفوظة."
                : "معطّلة في الإعدادات المحفوظة."}
          </p>
          {settings === undefined ? null : (
            <p>
              آخر تحديث محفوظ{" "}
              <time dateTime={settings.updatedAt}>
                {adminDate(settings.updatedAt)}
              </time>
            </p>
          )}
        </div>
        <Button
          variant="primary"
          size="md"
          disabled={!canSave}
          aria-pressed={settings?.globalEnabled}
          onClick={() => {
            if (!canSave) return;
            setGlobalChange({
              key: "global",
              enabled: !settings.globalEnabled,
              expectedVersion: settings.version,
            });
          }}
        >
          {settings === undefined
            ? "تغيير حالة الإعلانات العامة"
            : settings.globalEnabled
              ? "تعطيل الإعلانات العامة"
              : "تفعيل الإعلانات العامة"}
        </Button>
      </section>

      <section className={styles["providerCard"]}>
        <div>
          <ShieldCheck aria-hidden="true" />
          <span>المزود</span>
          <strong>{ADVERTISEMENT_PROVIDER}</strong>
        </div>
        <div>
          <Monitor aria-hidden="true" />
          <span>حالة الإعداد</span>
          <strong>
            {settings?.providerStatus === "unavailable"
              ? "بانتظار الربط"
              : "الربط مؤجل"}
          </strong>
        </div>
        <p>
          تظهر المعاينة المحلية في الصفحة الرئيسية عند السماح بها في بيئة
          التطوير وتفعيل المفتاحين. معاينة الموضع هنا متاحة في أي وقت.
        </p>
      </section>

      <section aria-labelledby="placements-title">
        <div className={styles["sectionHeading"]}>
          <Megaphone aria-hidden="true" />
          <div>
            <h2 id="placements-title">المواضع المعتمدة</h2>
            <p>موضع واحد كحد أقصى في الصفحة المؤهلة.</p>
          </div>
        </div>
        <div className={styles["placementGrid"]}>
          {ADMIN_AD_PLACEMENTS.map((placement) => {
            const isHome = placement.type === "home-banner";
            const enabled = isHome
              ? settings?.homeBannerEnabled
              : catalogPreviewEnabled;
            return (
              <article className={styles["placementCard"]} key={placement.type}>
                <div className={styles["placementHeader"]}>
                  <div>
                    <h3>{ADMIN_AD_PLACEMENT_LABELS[placement.type]}</h3>
                    <span>{placement.routes.join(" · ")}</span>
                  </div>
                  <Button
                    variant={enabled ? "subtle" : "secondary"}
                    size="sm"
                    active={enabled === true}
                    aria-pressed={enabled}
                    disabled={isHome && !canSave}
                    onClick={() => {
                      if (!isHome) {
                        toggleCatalogPreview();
                      } else if (canSave) {
                        void saveAdSetting({
                          key: "home-banner",
                          enabled: !settings.homeBannerEnabled,
                          expectedVersion: settings.version,
                        });
                      }
                    }}
                  >
                    {enabled === undefined
                      ? "تغيير حالة الموضع"
                      : enabled
                        ? "تعطيل الموضع"
                        : "تفعيل الموضع"}
                  </Button>
                </div>
                <dl>
                  <div>
                    <dt>الأبعاد المتوقعة</dt>
                    <dd>
                      {ADVERTISEMENT_PLACEMENTS[placement.type].dimensions}
                    </dd>
                  </div>
                  <div>
                    <dt>حالة الإعداد</dt>
                    <dd>بانتظار الربط</dd>
                  </div>
                </dl>
                <p>{placement.location}</p>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setPreviewPlacement(placement.type);
                  }}
                >
                  <Eye aria-hidden="true" /> معاينة الموضع
                </Button>
              </article>
            );
          })}
        </div>
      </section>

      <section className={styles["adBlockCard"]}>
        <div>
          <h2>رسالة دعم Fury عند حجب الإعلان</h2>
          <p>رسالة غير منبثقة ولا تمنع الوصول إلى المحتوى.</p>
        </div>
        <Button
          variant="secondary"
          size="md"
          onClick={() => {
            setAdBlockPreviewOpen(true);
          }}
        >
          <Eye aria-hidden="true" /> معاينة تنبيه مانع الإعلانات
        </Button>
      </section>

      {previewPlacement === null ? null : (
        <div className={styles["previewPanel"]}>
          <div className={styles["previewHeading"]}>
            <h2>معاينة {ADMIN_AD_PLACEMENT_LABELS[previewPlacement]}</h2>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setPreviewPlacement(null);
              }}
            >
              إغلاق المعاينة
            </Button>
          </div>
          <AdvertisementSlot
            key={previewPlacement}
            placement={previewPlacement}
            preview
          />
        </div>
      )}

      <AdminAdBlockPreviewModal
        isOpen={adBlockPreviewOpen}
        onClose={() => {
          setAdBlockPreviewOpen(false);
        }}
      />
      <AdminConfirmDialog
        isOpen={globalChange !== null}
        title={
          globalChange?.enabled
            ? "تأكيد تفعيل الإعلانات العامة"
            : "تأكيد تعطيل الإعلانات العامة"
        }
        description="سيُحفظ هذا التغيير. يظل العرض الفعلي بانتظار ربط المزود."
        confirmLabel={globalChange?.enabled ? "تفعيل الآن" : "تعطيل الآن"}
        cancelLabel="إلغاء"
        confirmDisabled={!canSave}
        onConfirm={() => {
          if (globalChange === null || !canSave) return;
          setGlobalChange(null);
          void saveAdSetting(globalChange);
        }}
        onCancel={() => {
          setGlobalChange(null);
        }}
      />
    </div>
  );
}
