"use client";

import { useLayoutEffect, useRef, useState } from "react";
import type { ReaderProgressState } from "../model/reader-progress";
import { readerSaveMessage } from "../model/reader.presentation";

export function ReaderSaveFeedback({
  state,
  completed = false,
  changedAnchor = false,
  className,
  onLayoutShift,
  reconcile,
  retry,
}: Readonly<{
  state: ReaderProgressState;
  completed?: boolean;
  changedAnchor?: boolean;
  className?: string | undefined;
  onLayoutShift?: ((delta: number) => void) | undefined;
  reconcile: () => Promise<void>;
  retry: () => Promise<void>;
}>) {
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = root.current;
    if (
      element === null ||
      onLayoutShift === undefined ||
      typeof ResizeObserver === "undefined"
    )
      return;
    let previous = element.getBoundingClientRect();
    const trackScroll = () => {
      previous = element.getBoundingClientRect();
    };
    const observer = new ResizeObserver(() => {
      const current = element.getBoundingClientRect();
      if (
        previous.bottom < 0 &&
        current.bottom < 0 &&
        current.height !== previous.height
      ) {
        const delta = current.bottom - previous.bottom;
        if (Math.abs(delta) > 0.5) onLayoutShift(delta);
      }
      previous = element.getBoundingClientRect();
    });
    observer.observe(element);
    window.addEventListener("scroll", trackScroll, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", trackScroll);
    };
  }, [onLayoutShift]);
  const [checking, setChecking] = useState(false);
  const check = async () => {
    setChecking(true);
    try {
      await reconcile();
    } finally {
      setChecking(false);
    }
  };
  return (
    <div className={className} ref={root}>
      {changedAnchor ? (
        <p role="status" aria-label="تغيّر موضع القراءة">
          تغيّر محتوى الفصل، فبدأت القراءة من بدايته بدلًا من الموضع السابق.
          {completed
            ? " إكمال الفصل السابق محفوظ؛ لا يعني ذلك قراءة المحتوى الجديد."
            : ""}
        </p>
      ) : null}
      <p role="status" aria-label="حالة حفظ موضع القراءة">
        {readerSaveMessage(state, completed && !changedAnchor)}
      </p>
      {state.phase === "uncertain" || state.phase === "conflict" ? (
        <button
          type="button"
          className="button button--small"
          disabled={checking}
          onClick={() => {
            void check();
          }}
        >
          {checking ? "جارٍ التحقق من الموضع" : "التحقق من الموضع المحفوظ"}
        </button>
      ) : null}
      {state.phase === "uncertain" && state.checked === true ? (
        <button
          type="button"
          className="button button--small"
          disabled={checking}
          onClick={() => {
            void retry();
          }}
        >
          إعادة محاولة الحفظ
        </button>
      ) : null}
    </div>
  );
}
