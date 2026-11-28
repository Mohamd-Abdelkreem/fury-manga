"use client";

import { useState } from "react";
import {
  Activity,
  BookOpen,
  Mail,
  Plus,
  ShieldAlert,
  Users,
} from "lucide-react";
import { useAdminOverview } from "../../hooks/admin-overview.hooks";
import { overviewCount } from "../../model/admin-metrics";
import { presentOverviewActivity } from "../../model/admin-overview";
import { AdminNoticeBanner } from "../AdminNoticeBanner/AdminNoticeBanner";
import { AdminPageHeader } from "../AdminPageHeader/AdminPageHeader";
import { AdminStatCard } from "../AdminStatCard/AdminStatCard";
import styles from "./AdminDashboard.module.css";

export function AdminDashboard() {
  const overview = useAdminOverview();
  const metrics = overview.data?.metrics;
  const activities = overview.data?.activity.map(presentOverviewActivity);
  const openReports = metrics?.openReports;
  const [noticeDismissed, setNoticeDismissed] = useState(false);

  return (
    <div>
      <AdminPageHeader
        breadcrumbs={[
          { label: "لوحة الإدارة", href: "/admin/dashboard" },
          { label: "نظرة عامة" },
        ]}
        title="لوحة التحكم الإدارية"
        description="الأعمال والتصنيفات المحفوظة متاحة في صفحاتها. تعرض اللوحة أحدث إحصاءات الإدارة ونشاطها."
        primaryAction={{
          label: "إنشاء عمل جديد",
          href: "/admin/works/new",
          icon: Plus,
        }}
        secondaryAction={{
          label: "إدارة الأعمال",
          href: "/admin/works",
          icon: BookOpen,
        }}
      />

      {overview.isError ? (
        <AdminNoticeBanner
          title="تعذر تحميل نظرة عامة"
          description="أعد المحاولة لجلب إحصاءات الإدارة ونشاطها."
          actionLabel="إعادة المحاولة"
          onAction={() => {
            void overview.refetch();
          }}
        />
      ) : null}
      {openReports !== undefined && openReports > 0 && !noticeDismissed ? (
        <AdminNoticeBanner
          variant="warning"
          title="تنبيه: بلاغات مفتوحة تحتاج للمراجعة"
          description={`تعرض هذه اللوحة ${openReports.toLocaleString("ar-EG")} بلاغات تحتاج إلى مراجعة.`}
          actionLabel="مراجعة البلاغات"
          actionHref="/admin/reports"
          onDismiss={() => {
            setNoticeDismissed(true);
          }}
        />
      ) : null}

      <section aria-label="إحصاءات الإدارة" className={styles["statsGrid"]}>
        <AdminStatCard
          title="الفصول المنشورة"
          value={overviewCount(metrics, "publishedChapters")}
          icon={BookOpen}
        />
        <AdminStatCard
          title="المستخدمون النشطون"
          value={overviewCount(metrics, "activeUsers")}
          icon={Users}
        />
        <AdminStatCard
          title="البلاغات المفتوحة"
          value={overviewCount(metrics, "openReports")}
          icon={ShieldAlert}
          action={{ label: "فحص البلاغات", href: "/admin/reports" }}
        />
        <AdminStatCard
          title="رسائل التواصل"
          value={overviewCount(metrics, "unreadMessages")}
          icon={Mail}
          action={{ label: "قراءة الرسائل", href: "/admin/contact" }}
        />
      </section>

      <section aria-label="سجل النشاط" className={styles["panel"]}>
        <div className={styles["panelHeader"]}>
          <h2 className={styles["panelTitle"]}>
            <Activity className={styles["panelTitleIcon"]} aria-hidden="true" />
            <span>سجل النشاط</span>
          </h2>
        </div>
        <div className={styles["activityList"]} aria-busy={overview.isPending}>
          {activities?.length === 0 ? <p>لا يوجد نشاط مسجل.</p> : null}
          {activities?.slice(0, 5).map((event) => (
            <div key={event.id} className={styles["activityItem"]}>
              <div className={styles["activityDot"]} aria-hidden="true" />
              <div className={styles["activityContent"]}>
                <h3 className={styles["activityTitle"]}>{event.title}</h3>
                <p className={styles["activityDesc"]}>{event.description}</p>
                <span className={styles["activityMeta"]}>
                  {event.timestamp}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
