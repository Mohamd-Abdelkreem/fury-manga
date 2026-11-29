"use client";

import {
  ArrowUpLeft,
  BookOpen,
  Bookmark,
  Compass,
  Gift,
  Library,
  Settings,
  Bell,
} from "lucide-react";
import Link from "next/link";
import type { Route } from "next";

import { AccountIdentityArtwork } from "@/features/account/components/IdentityArtwork/IdentityArtwork";
import { useRenditionBox } from "@/features/media/hooks/use-rendition-box";
import { Button } from "@/components/ui/Button/Button";
import { FeatureState } from "@/components/ui/FeatureState/FeatureState";
import { useSession } from "@/features/auth/hooks/auth.hooks";
import {
  libraryScope,
  useLibraryAccess,
  useLibrarySummary,
} from "@/features/library/hooks/library.hooks";
import { PublicWorkImage } from "@/features/public-catalog/components/PublicWorkImage";

import styles from "./DashboardOverview.module.css";

const kindLabels = {
  illustrated: "عمل مصوّر",
  text: "عمل نصي",
} as const;

export function DashboardOverview() {
  const user = useSession().data?.user ?? null;
  const summary = useLibrarySummary();
  const { ref: setAvatarSlot, width: avatarWidth } =
    useRenditionBox<HTMLSpanElement>(56);
  const access = useLibraryAccess(libraryScope("summary"));

  if (user === null) return null;

  if (access.denied) {
    return (
      <main className="workspace-main" id="main-content">
        <FeatureState
          kind="error"
          title="تعذّر عرض ملخص الحساب"
          message="بيانات جلستك ما زالت آمنة. أعد المحاولة لعرض ملخصات الواجهة."
          actionLabel="إعادة المحاولة"
          onRetry={() => {
            void summary.refetch();
          }}
        />
      </main>
    );
  }

  const summaryFailed = summary.isError;
  const summaryRefreshing = summary.isFetching && summary.data !== undefined;

  if (summary.isPending) {
    return (
      <main className="workspace-main" id="main-content">
        <FeatureState
          kind="loading"
          title="جارٍ تجهيز لوحة حسابك"
          message="نرتب ملخص المكتبة في مساحة واحدة."
        />
      </main>
    );
  }

  if (summaryFailed && summary.data === undefined) {
    return (
      <main className="workspace-main" id="main-content">
        <FeatureState
          kind="error"
          title="تعذّر عرض ملخص الحساب"
          message="بيانات جلستك ما زالت آمنة. أعد المحاولة لعرض ملخصات الواجهة."
          actionLabel="إعادة المحاولة"
          onRetry={() => {
            void summary.refetch();
          }}
        />
      </main>
    );
  }

  const data = summary.data;

  const firstName = user.fullName.trim().split(/\s+/u)[0] ?? user.fullName;
  const savedWorks = data.savedWorks;
  // The continue-reading panel shows the Works that carry a canonical resume, so the
  // panel and the library card point at the same Chapter.
  const resumableWorks = savedWorks.filter(
    (work) =>
      work.resume.state === "available" || work.resume.state === "unavailable",
  );

  return (
    <main
      className={`workspace-main ${styles["main"] ?? ""}`}
      id="main-content"
    >
      {summaryFailed ? (
        <div className={styles["metricDescription"]} role="status">
          <p>
            لم يكتمل تحديث ملخص الحساب. المحفوظات المعروضة هي الأحدث ما تم
            تأكيده.
          </p>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              void summary.refetch();
            }}
          >
            إعادة المحاولة
          </Button>
        </div>
      ) : null}
      {summaryRefreshing ? (
        <p className={styles["metricDescription"]} role="status">
          جارٍ تحديث ملخص الحساب.
        </p>
      ) : null}
      <header className={styles["hero"]}>
        <div className={styles["identity"]}>
          <div className={styles["avatarWrap"]}>
            <span
              ref={setAvatarSlot}
              className={styles["avatar"]}
              aria-hidden="true"
            >
              <AccountIdentityArtwork
                initials={user.fullName.slice(0, 1).toLocaleUpperCase("ar")}
                size={avatarWidth}
                shape="rounded"
              />
            </span>
          </div>
          <div>
            <p className="eyebrow">مساحة القراءة الشخصية</p>
            <h1>مرحبًا، {firstName}</h1>
            <p className={styles["email"]} dir="ltr">
              {user.email}
            </p>
          </div>
        </div>

        <div className={styles["heroActions"]}>
          <span className="status-badge">
            <i aria-hidden="true" />
            {user.status === "ACTIVE" ? "الحساب نشط" : "الحساب غير متاح"}
          </span>
        </div>
      </header>

      <section className={styles["metricsGrid"]} aria-label="إحصائيات الحساب">
        <div className={styles["metricCard"]}>
          <div className={styles["metricHeader"]}>
            <div className={styles["metricIconWrapPrimary"]}>
              <Bell size={18} aria-hidden="true" />
            </div>
          </div>
          <div className={styles["metricValue"]}>
            {data.unreadNotificationCount?.toLocaleString("ar-EG") ?? "—"}
          </div>
          <div className={styles["metricLabel"]}>إشعارات غير مقروءة</div>
          <p className={styles["metricDescription"]}>
            إشعارات حسابك التي لم تقرأها بعد.
          </p>
        </div>

        <div className={styles["metricCard"]}>
          <div className={styles["metricHeader"]}>
            <div className={styles["metricIconWrap"]}>
              <Bookmark size={18} aria-hidden="true" />
            </div>
          </div>
          <div className={styles["metricValue"]}>
            {data.bookmarkCount.toLocaleString("ar-EG")}
          </div>
          <div className={styles["metricLabel"]}>
            الأعمال المحفوظة في المكتبة
          </div>
          <p className={styles["metricDescription"]}>
            القصص والروايات المضافة إلى قائمة القراءة للوصول السريع إليها.
          </p>
        </div>

        <div className={styles["metricCard"]}>
          <div className={styles["metricHeader"]}>
            <div className={styles["metricIconWrap"]}>
              <BookOpen size={18} aria-hidden="true" />
            </div>
          </div>
          <div className={styles["metricValue"]}>
            {data.ratingCount.toLocaleString("ar-EG")}
          </div>
          <div className={styles["metricLabel"]}>الأعمال التي قيّمتها</div>
          <p className={styles["metricDescription"]}>
            الأعمال التي سجّلت تقييمك الخاص فيها.
          </p>
        </div>

        <div className={styles["metricCard"]}>
          <div className={styles["metricHeader"]}>
            <div className={styles["metricIconWrap"]}>
              <Gift size={18} aria-hidden="true" />
            </div>
          </div>
          <div className={styles["metricValue"]}>
            {data.ownedGiftCount?.toLocaleString("ar-EG") ?? "—"}
          </div>
          <div className={styles["metricLabel"]}>تصاميم وزخارف ممتلكة</div>
          <p className={styles["metricDescription"]}>
            إطارات الصور وزخارف التعليقات الممنوحة لحسابك.
          </p>
        </div>
      </section>

      <div className={styles["grid"]}>
        <section className={styles["panel"]} aria-labelledby="continue-title">
          <div className={styles["panelHeading"]}>
            <div>
              <span className={styles["marker"]} aria-hidden="true" />
              <h2 id="continue-title">متابعة القراءة</h2>
            </div>
            <BookOpen aria-hidden="true" />
          </div>

          {resumableWorks.length === 0 ? (
            <div className={styles["empty"]}>
              <p>لا توجد قراءة يمكنك متابعتها حاليًا.</p>
              <Link href="/discover">استكشف الأعمال المصوّرة</Link>
            </div>
          ) : (
            <div className={styles["savedWorks"]}>
              {resumableWorks.map((work) => (
                <article key={work.workId}>
                  <div className={styles["miniCover"]}>
                    <PublicWorkImage
                      slug={work.slug ?? ""}
                      kind="cover-card"
                      alt={work.title ?? ""}
                    />
                  </div>
                  <div>
                    <h3 dir="auto">{work.title ?? ""}</h3>
                    <p>
                      {work.resume.state === "unavailable" ? (
                        "غير متاح حاليًا"
                      ) : (
                        <Link
                          href={
                            `/story/${work.slug ?? ""}/chapter/${String(work.resume.chapterNumber ?? 1).padStart(2, "0")}` as Route
                          }
                        >
                          {`الفصل ${String(work.resume.chapterNumber ?? 1)}`}
                        </Link>
                      )}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <section className={styles["panel"]} aria-labelledby="library-title">
          <div className={styles["panelHeading"]}>
            <div>
              <span className={styles["marker"]} aria-hidden="true" />
              <h2 id="library-title">ملخص المكتبة</h2>
            </div>
            <span className={styles["count"]}>
              <Bookmark aria-hidden="true" />
              {data.bookmarkCount.toLocaleString("ar-EG")}
            </span>
          </div>

          {savedWorks.length === 0 ? (
            <div className={styles["empty"]}>
              <p>مكتبتك فارغة. احفظ عملًا لتراه هنا.</p>
              <Link href="/discover">العثور على عمل</Link>
            </div>
          ) : (
            <div className={styles["savedWorks"]}>
              {savedWorks.map((work) => (
                <article key={work.workId}>
                  <div className={styles["miniCover"]}>
                    <PublicWorkImage
                      slug={work.slug ?? ""}
                      kind="cover-card"
                      alt={work.title ?? ""}
                    />
                  </div>
                  <div>
                    <h3 dir="auto">{work.title ?? "عمل محفوظ غير متاح"}</h3>
                    <p>
                      {work.contentType === null
                        ? "غير متاح حاليًا"
                        : kindLabels[work.contentType]}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          )}

          <Link className={styles["textAction"]} href="/library">
            عرض المكتبة كاملة
            <ArrowUpLeft aria-hidden="true" />
          </Link>
        </section>

        <section className={styles["panel"]} aria-labelledby="gifts-title">
          <div className={styles["panelHeading"]}>
            <div>
              <span className={styles["marker"]} aria-hidden="true" />
              <h2 id="gifts-title">الهدايا والمظهر</h2>
            </div>
            <Gift aria-hidden="true" />
          </div>

          <div className={styles["empty"]}>
            <p>يمكنك إدارة إطارات الصور وزخارف التعليقات من إعدادات الحساب.</p>
          </div>

          <Link className={styles["textAction"]} href="/settings#avatar-frame">
            إدارة الهدايا
            <ArrowUpLeft aria-hidden="true" />
          </Link>
        </section>

        <section className={styles["panel"]} aria-labelledby="explore-title">
          <div className={styles["panelHeading"]}>
            <div>
              <span className={styles["marker"]} aria-hidden="true" />
              <h2 id="explore-title">روابط سريعة واستكشاف</h2>
            </div>
            <Compass aria-hidden="true" />
          </div>

          <nav
            className={styles["quickActions"]}
            aria-label="إجراءات الحساب السريعة"
          >
            <Link href="/settings">
              <Settings aria-hidden="true" />
              فتح الإعدادات
            </Link>
            <Link href="/library">
              <Bookmark aria-hidden="true" />
              فتح المكتبة
            </Link>
            <Link href="/discover">
              <Compass aria-hidden="true" />
              استكشاف المانجا
            </Link>
            <Link href="/stories">
              <Library aria-hidden="true" />
              استكشاف الروايات
            </Link>
          </nav>
        </section>
      </div>
    </main>
  );
}
