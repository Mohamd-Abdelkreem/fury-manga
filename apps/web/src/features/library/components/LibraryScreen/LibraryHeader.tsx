import { BookOpenText, Compass, LibraryBig } from "lucide-react";
import Link from "next/link";

import type { LibraryTotalsView } from "../../model/library.state";
import styles from "./LibraryScreen.module.css";

export function LibraryHeader({
  totals,
}: Readonly<{ totals: LibraryTotalsView }>) {
  return (
    <section className={styles["hero"]} aria-labelledby="library-title">
      <div className={styles["heroCopy"]}>
        <span className={styles["eyebrow"]}>
          <LibraryBig aria-hidden="true" />
          مساحتك القرائية
        </span>
        <h1 id="library-title">المكتبة والمحفوظات</h1>
        <p>
          جميع أعمالك المصوّرة والروايات المحفوظة في مكان واحد، مرتبة ومحدثة من
          محفوظاتك الحقيقية.
        </p>
        <div className={styles["discoverLinks"]}>
          <Link href="/discover">
            <Compass aria-hidden="true" />
            استكشف المانجا
          </Link>
          <Link href="/stories">
            <BookOpenText aria-hidden="true" />
            استكشف الروايات
          </Link>
        </div>
      </div>
      <div className={styles["stats"]} aria-label="ملخص المكتبة">
        <div>
          <strong>{totals.bookmarkCount}</strong>
          <span>إجمالي المحفوظات</span>
        </div>
        <div>
          <strong>{totals.availableIllustratedCount}</strong>
          <span>أعمال مصوّرة</span>
        </div>
        <div>
          <strong>{totals.availableTextCount}</strong>
          <span>أعمال نصية</span>
        </div>
        <div>
          <strong>{totals.unavailableCount}</strong>
          <span>غير متاحة حاليًا</span>
        </div>
      </div>
    </section>
  );
}
