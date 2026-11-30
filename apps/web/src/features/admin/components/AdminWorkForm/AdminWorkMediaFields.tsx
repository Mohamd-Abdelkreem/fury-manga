import { ImageIcon } from "lucide-react";
import { useFormContext } from "react-hook-form";
import { Button } from "@/components/ui/Button/Button";
import { AdminMediaCandidatePicker } from "@/features/media/components/AdminMediaCandidatePicker";
import type { MediaDraftSelection } from "../../model/admin-work-editor";
import type { FormValues } from "../../model/admin-work-form";
import styles from "./AdminWorkForm.module.css";

type Props = Readonly<{
  values: FormValues;
  coverSelection: MediaDraftSelection;
  backgroundSelection: MediaDraftSelection;
  onCoverSelected: (assetId: string | null) => void;
  onBackgroundSelected: (assetId: string | null) => void;
  onClearCover: () => void;
  onClearBackground: () => void;
  onKeepCover: () => void;
  onKeepBackground: () => void;
}>;

export function AdminWorkMediaFields({
  values,
  coverSelection,
  backgroundSelection,
  onCoverSelected,
  onBackgroundSelected,
  onClearCover,
  onClearBackground,
  onKeepCover,
  onKeepBackground,
}: Props) {
  const {
    formState: { errors },
  } = useFormContext<FormValues>();
  return (
    <section className={styles["formCard"]}>
      <div className={styles["sectionHeader"]}>
        <h2 className={styles["sectionTitle"]}>
          <ImageIcon className={styles["sectionIcon"]} aria-hidden="true" />
          الوسائط الخاصة بالمسودة
        </h2>
      </div>

      <div className={styles["mediaRow"]}>
        <div className={styles["mediaCard"]}>
          <div className={styles["mediaCardHeader"]}>
            <span className={styles["label"]}>غلاف العمل (3:4)</span>
          </div>
          <div className={styles["mediaPicker"]}>
            <AdminMediaCandidatePicker
              key={`cover-${values.coverAssetId ?? "none"}`}
              mediaClass="work_cover"
              label="رفع غلاف جديد"
              hint={
                <>
                  المقاس المقترح <bdi dir="ltr">1200 × 1600</bdi> بكسل (عرض ×
                  ارتفاع).
                </>
              }
              initialAssetId={values.coverAssetId}
              onAssetSelected={onCoverSelected}
            />
          </div>
          {errors.coverAssetId?.message ? (
            <p className={styles["errorMessage"]} role="alert">
              {errors.coverAssetId.message}
            </p>
          ) : null}
          <div className={styles["mediaCardFooter"]}>
            {coverSelection.candidateAssetId !== null ? (
              <p className={styles["hint"]} role="status">
                سيُربط الوسيط المختار بالمسودة عند الحفظ.
              </p>
            ) : values.coverAssetId !== null && coverSelection.clearAttached ? (
              <p className={styles["hint"]} role="status">
                سيُزال الغلاف المرتبط عند حفظ المسودة.
              </p>
            ) : values.coverAssetId !== null ? (
              <p className={styles["hint"]}>
                الغلاف مرتبط بالعمل المحفوظ؛ لم يتغير الربط بعد.
              </p>
            ) : (
              <p className={styles["hint"]}>لم يُربط غلاف بالمسودة بعد.</p>
            )}
            {values.coverAssetId !== null && coverSelection.clearAttached ? (
              <Button variant="secondary" size="xs" onClick={onKeepCover}>
                إبقاء الغلاف الحالي
              </Button>
            ) : values.coverAssetId !== null ||
              coverSelection.candidateAssetId !== null ? (
              <Button variant="danger" size="xs" onClick={onClearCover}>
                إزالة الغلاف عند الحفظ
              </Button>
            ) : null}
          </div>
        </div>

        <div className={styles["mediaCard"]}>
          <div className={styles["mediaCardHeader"]}>
            <span className={styles["label"]}>خلفية العمل (16:9)</span>
          </div>
          <div className={styles["mediaPicker"]}>
            <AdminMediaCandidatePicker
              key={`background-${values.backgroundAssetId ?? "none"}`}
              mediaClass="work_background"
              label="رفع خلفية جديدة"
              hint={
                <>
                  المقاس المقترح <bdi dir="ltr">1600 × 900</bdi> بكسل (عرض ×
                  ارتفاع).
                </>
              }
              initialAssetId={values.backgroundAssetId}
              onAssetSelected={onBackgroundSelected}
            />
          </div>
          <div className={styles["mediaCardFooter"]}>
            {backgroundSelection.candidateAssetId !== null ? (
              <p className={styles["hint"]} role="status">
                ستُربط الخلفية المختارة بالمسودة عند الحفظ.
              </p>
            ) : values.backgroundAssetId !== null &&
              backgroundSelection.clearAttached ? (
              <p className={styles["hint"]} role="status">
                ستُزال الخلفية المرتبطة عند حفظ المسودة.
              </p>
            ) : values.backgroundAssetId !== null ? (
              <p className={styles["hint"]}>
                الخلفية مرتبطة بالعمل المحفوظ؛ لم يتغير الربط بعد.
              </p>
            ) : (
              <p className={styles["hint"]}>لا توجد خلفية مرتبطة بالمسودة.</p>
            )}
            {values.backgroundAssetId !== null &&
            backgroundSelection.clearAttached ? (
              <Button variant="secondary" size="xs" onClick={onKeepBackground}>
                إبقاء الخلفية الحالية
              </Button>
            ) : values.backgroundAssetId !== null ||
              backgroundSelection.candidateAssetId !== null ? (
              <Button variant="danger" size="xs" onClick={onClearBackground}>
                إزالة الخلفية عند الحفظ
              </Button>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
