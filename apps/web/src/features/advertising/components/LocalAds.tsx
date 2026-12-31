"use client";
import { useEffect, useState } from "react";
import type { AdDecision } from "@fury/contracts";
import { attempt } from "../model/frequency";
import { startPreview, openDemo } from "./local-provider";
import styles from "./local-provider.module.css";

export function LocalAds({ decision }: { decision: AdDecision }) {
  const [message, setMessage] = useState("");
  const { push, interstitial } = decision;
  useEffect(() => {
    if (
      process.env.NODE_ENV !== "development" ||
      (interstitial === null && push === null)
    )
      return;
    return startPreview({ push, interstitial });
  }, [push, interstitial]);
  const minutes = decision.popunder;
  if (process.env.NODE_ENV !== "development" || minutes === null) return null;
  return (
    <div dir="rtl">
      <button
        className={styles["test"]}
        type="button"
        onClick={() => {
          const shown =
            !document.querySelector("[data-ad-demo]") &&
            attempt("popunder", minutes, openDemo);
          setMessage(
            shown
              ? "تم فتح المعاينة المحلية"
              : "المعاينة غير متاحة الآن. انتظر انتهاء المهلة وتحقق من إعدادات النوافذ والتخزين.",
          );
        }}
      >
        اختبار Popunder محلي في نافذة جديدة
      </button>
      <span role="status">{message}</span>
    </div>
  );
}
