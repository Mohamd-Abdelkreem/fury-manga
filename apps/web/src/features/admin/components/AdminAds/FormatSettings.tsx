import { useEffect, useRef, useState } from "react";
import type {
  AdvertisingSettings,
  UpdateAdvertisingSettingsInput,
} from "@fury/contracts";
import { Button } from "@/components/ui/Button/Button";
import {
  present,
  openDemo,
} from "@/features/advertising/components/local-provider";
import styles from "./AdminAds.module.css";

const formats = [
  {
    key: "banner",
    label: "Display Banner",
    field: "bannerEnabled",
    interval: null,
  },
  {
    key: "push",
    label: "In-Page Push",
    field: "pushEnabled",
    interval: "pushMinutes",
  },
  {
    key: "interstitial",
    label: "Interstitial",
    field: "interstitialEnabled",
    interval: "interstitialMinutes",
  },
  {
    key: "popunder",
    label: "Popunder",
    field: "popunderEnabled",
    interval: "popunderMinutes",
  },
] as const;
type Props = {
  settings: AdvertisingSettings;
  disabled: boolean;
  preview: boolean;
  save: (input: UpdateAdvertisingSettingsInput) => Promise<void>;
};

function Interval({
  field,
  settings,
  disabled,
  save,
}: Omit<Props, "preview"> & {
  field: NonNullable<(typeof formats)[number]["interval"]>;
}) {
  const [value, setValue] = useState(String(settings[field]));
  const minutes = Number(value);
  const invalid = !Number.isInteger(minutes) || minutes < 1 || minutes > 1440;
  return (
    <>
      <label>
        الفاصل بالدقائق (المحفوظ {settings[field]}){" "}
        <input
          type="number"
          min="1"
          max="1440"
          value={value}
          aria-invalid={invalid}
          onChange={(e) => {
            setValue(e.target.value);
          }}
        />
      </label>
      {invalid ? (
        <span role="alert">أدخل عددًا صحيحًا من 1 إلى 1440 دقيقة.</span>
      ) : null}
      <Button
        size="sm"
        variant="secondary"
        disabled={disabled || invalid || minutes === settings[field]}
        onClick={() => {
          if (!disabled && !invalid)
            void save({
              key: field,
              minutes,
              expectedVersion: settings.version,
            });
        }}
      >
        حفظ الفاصل
      </Button>
    </>
  );
}

export function FormatSettings({ settings, disabled, preview, save }: Props) {
  const cleanup = useRef<(() => void) | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  useEffect(() => () => cleanup.current?.(), [preview]);
  return (
    <section>
      <h2>أنواع الإعلانات</h2>
      <p>
        فاصل مشترك لا يقل عن خمس دقائق بين الإعلانات غير المضمّنة. لا ينطبق على
        معاينات الإدارة.
      </p>
      {failed ? (
        <p role="alert">
          تعذّر فتح المعاينة. تحقق من السماح بالنوافذ ثم حاول مجددًا.
        </p>
      ) : null}
      <div className={styles["placementGrid"]}>
        {formats.map(({ key, field, label, interval }) => (
          <article key={key} className={styles["placementCard"]}>
            <h3 dir="ltr">{label}</h3>
            <Button
              variant="secondary"
              size="sm"
              disabled={disabled}
              aria-pressed={settings[field]}
              onClick={() => {
                if (!disabled)
                  void save({
                    key,
                    enabled: !settings[field],
                    expectedVersion: settings.version,
                  });
              }}
            >
              {settings[field] ? "تعطيل النوع" : "تفعيل النوع"}
            </Button>
            {interval === null ? (
              <p>مرة واحدة لكل زيارة. اختر معاينة الموضع أدناه.</p>
            ) : (
              <>
                <Interval
                  key={settings[interval]}
                  field={interval}
                  settings={settings}
                  disabled={disabled}
                  save={save}
                />
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={!preview}
                  onClick={() => {
                    if (!preview) return;
                    cleanup.current?.();
                    if (key === "popunder") setFailed(!openDemo());
                    else {
                      cleanup.current = present(key);
                      setFailed(!cleanup.current);
                    }
                  }}
                >
                  {key === "popunder"
                    ? "فتح معاينة محلية في نافذة جديدة"
                    : "معاينة محلية"}
                </Button>
              </>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}
