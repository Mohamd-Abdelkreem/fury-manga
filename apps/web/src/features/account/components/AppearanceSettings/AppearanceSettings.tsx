"use client";

import { Check, Gift, MessageCircle, UserRound } from "lucide-react";
import type { CSSProperties } from "react";

import { Button } from "@/components/ui/Button/Button";
import { FeatureState } from "@/components/ui/FeatureState/FeatureState";
import { useAppearanceAutosave } from "@/features/account/hooks/use-appearance-autosave";
import { useAppearanceInventory } from "@/features/account/hooks/use-appearance-inventory";
import {
  avatarRenditionPath,
  designRenditionPath,
} from "@/features/account/model/appearance-renditions";
import { IdentityArtwork } from "../IdentityArtwork/IdentityArtwork";
import { FrameThumbnail } from "./FrameThumbnail";
import { useSession } from "@/features/auth/hooks/auth.hooks";
import { AppearanceThumbnail } from "@/features/media/components/AppearanceThumbnail";
import { useDecorationBorder } from "@/features/media/hooks/use-decoration-border";
import { useAppearanceResourceState } from "@/features/media/hooks/use-appearance-resource";

import styles from "./AppearanceSettings.module.css";

export function AppearanceSettings() {
  const user = useSession().data?.user ?? null;
  const initials = user?.fullName.slice(0, 1).toLocaleUpperCase("ar") ?? "";
  const autosave = useAppearanceAutosave();
  const frameId = autosave.selected("avatar_frame");
  const decorationId = autosave.selected("comment_decoration");
  const frameInventory = useAppearanceInventory(
    "avatar_frame",
    frameId,
    true,
    true,
  );
  const decorationInventory = useAppearanceInventory(
    "comment_decoration",
    decorationId,
    true,
    true,
  );
  const frames = frameInventory.items;
  const decorations = decorationInventory.items;
  const avatar = autosave.appearance.data?.avatar;
  const status = (
    kind: "avatar_frame" | "comment_decoration",
    error: boolean,
    pending: boolean,
  ) =>
    autosave.error(kind) ??
    (error || autosave.appearance.isError
      ? "تعذّر تحميل سجل التصاميم. أعد تحميل الصفحة للمحاولة."
      : pending || autosave.appearance.isPending
        ? "جارٍ تحميل التصاميم."
        : null);
  const frameStatus = status(
    "avatar_frame",
    frameInventory.isError,
    frameInventory.isPending,
  );
  const decorationStatus = status(
    "comment_decoration",
    decorationInventory.isError,
    decorationInventory.isPending,
  );
  const selectedFrame = frames.find(({ id }) => id === frameId);
  const selectedDecoration = decorations.find(({ id }) => id === decorationId);
  const avatarPath =
    avatar && autosave.appearance.data?.avatarRendition
      ? avatarRenditionPath(avatar.version, "display")
      : null;
  const framePath = selectedFrame?.thumbnail
    ? designRenditionPath(selectedFrame, "display")
    : null;
  const wornAvatar = useAppearanceResourceState(avatarPath);
  const wornFrame = useAppearanceResourceState(framePath);
  const framePending =
    frameId !== null &&
    selectedFrame === undefined &&
    !frameInventory.isError &&
    (frameInventory.isPending || frameInventory.hasNextPage);
  const loadOptionThumbnails =
    !autosave.appearance.isPending &&
    !framePending &&
    wornAvatar.settled &&
    wornFrame.settled;
  const decorationBorder = useDecorationBorder(
    selectedDecoration?.thumbnail
      ? designRenditionPath(selectedDecoration, "display")
      : null,
  );
  const selectedFrameName =
    selectedFrame?.label ?? (frameId === null ? "بلا إطار" : "الإطار المختار");
  const selectedDecorationName =
    selectedDecoration?.label ??
    (decorationId === null ? "التصميم الافتراضي" : "الزخرفة المختارة");
  const previewAccent =
    selectedFrame?.availability === "available"
      ? selectedFrame.accentColor
      : null;
  const frameStyle = previewAccent
    ? ({ "--frame-accent": previewAccent } as CSSProperties)
    : undefined;

  return (
    <>
      <section
        className={styles["section"]}
        id="avatar-frame"
        aria-labelledby="avatar-frame-title"
      >
        <div className={styles["heading"]}>
          <div>
            <p className="eyebrow">هدية المظهر</p>
            <h2 id="avatar-frame-title">إطار صورة الحساب</h2>
            <p>
              اختر إطارًا واحدًا من الهدايا المملوكة أو اترك الصورة بلا إطار.
            </p>
          </div>
          <Gift aria-hidden="true" />
        </div>
        <div className={styles["frameLayout"]}>
          <div
            className={`${styles["avatarPreview"] ?? ""} ${frameId === null ? (styles["noFrame"] ?? "") : ""}`}
            style={frameStyle}
            aria-label={`معاينة الصورة، ${selectedFrameName}`}
          >
            <span aria-hidden="true">
              <IdentityArtwork
                initials={initials}
                fallback={initials || <UserRound />}
                size={80}
                photo={avatarPath}
                frame={framePath}
              />
            </span>
          </div>
          {frames.length === 0 &&
          frameInventory.isSuccess &&
          autosave.appearance.isSuccess ? (
            <FeatureState
              kind="empty"
              title="لا توجد إطارات مملوكة"
              message="ستظهر إطارات صورة الحساب هنا عند منحها للحساب."
            />
          ) : frameInventory.data === undefined ? null : (
            <fieldset className={styles["choices"]}>
              <legend>الإطار النشط</legend>
              <label className={styles["choice"]}>
                <input
                  type="radio"
                  name="avatar-frame"
                  checked={frameId === null}
                  disabled={!autosave.appearance.data}
                  onChange={() => void autosave.choose("avatar_frame", null)}
                />
                <span className={styles["thumbnail"]} aria-hidden="true">
                  <UserRound />
                </span>
                <span>
                  <strong>بلا إطار</strong>
                  <small>الصورة الافتراضية من دون زخرفة.</small>
                </span>
                {frameId === null ? <Check aria-hidden="true" /> : null}
              </label>
              {frames.map((frame, index) => {
                const disabled =
                  frame.availability !== "available" ||
                  !autosave.appearance.data;
                return (
                  <label
                    className={styles["choice"]}
                    data-unavailable={disabled || undefined}
                    key={frame.id}
                    ref={
                      index === frames.length - 1
                        ? frameInventory.tailRef
                        : undefined
                    }
                  >
                    <input
                      type="radio"
                      name="avatar-frame"
                      value={frame.id}
                      checked={frameId === frame.id}
                      disabled={disabled}
                      onChange={() =>
                        void autosave.choose("avatar_frame", frame.id)
                      }
                    />
                    <FrameThumbnail
                      frame={frame}
                      label={initials || "F"}
                      className={styles["thumbnail"]}
                      accent={frame.accentColor}
                      load={loadOptionThumbnails}
                    />
                    <span>
                      <strong>{frame.label}</strong>
                      <small>{frame.description}</small>
                      <em>
                        {frame.availability === "available" ? "متاح" : "موقوف"}
                      </em>
                    </span>
                    {frameId === frame.id ? <Check aria-hidden="true" /> : null}
                  </label>
                );
              })}
            </fieldset>
          )}
        </div>
        <p className={styles["localNotice"]} role="status" aria-live="polite">
          {frameStatus ?? `الإطار المختار حاليًا: ${selectedFrameName}.`}
        </p>
      </section>

      <section
        className={styles["section"]}
        id="comment-decoration"
        aria-labelledby="comment-decoration-title"
      >
        <div className={styles["heading"]}>
          <div>
            <p className="eyebrow">هوية التعليق</p>
            <h2 id="comment-decoration-title">زخرفة التعليقات</h2>
            <p>
              عاين الزخرفة على تعليق عربي طويل قبل اختيارها. النص والأزرار تبقى
              مقروءة على الشاشات الضيقة.
            </p>
          </div>
          <MessageCircle aria-hidden="true" />
        </div>
        <article
          className={styles["commentPreview"]}
          data-tone={selectedDecoration?.tone ?? "default"}
          style={decorationBorder}
          aria-label={`معاينة تعليق، ${selectedDecorationName}`}
        >
          <div className={styles["commentMeta"]}>
            <span className={styles["commentAvatar"]}>?</span>
            <div>
              <strong>سلمى القارئة</strong>
              <small>قبل 12 دقيقة · الفصل 43</small>
            </div>
          </div>
          <p>
            أعجبني كيف حافظ الفصل على التوتر من دون أن يسرع الأحداث. تفاصيل
            المكان واضحة، والحوار الطويل بقي سهل المتابعة حتى على شاشة صغيرة؛
            أتمنى فقط أن نعرف سبب الرسالة الغامضة في الفصل القادم.
          </p>
          <div className={styles["commentActions"]}>
            <Button variant="ghost" size="xs" disabled>
              إعجاب · 24
            </Button>
          </div>
        </article>
        {decorations.length === 0 &&
        decorationInventory.isSuccess &&
        autosave.appearance.isSuccess ? (
          <FeatureState
            kind="empty"
            title="لا توجد زخارف مملوكة"
            message="سيبقى تصميم التعليق الافتراضي نشطًا حتى تُمنح زخرفة للحساب."
          />
        ) : decorationInventory.data === undefined ? null : (
          <fieldset className={styles["decorationChoices"]}>
            <legend>تصميم التعليق النشط</legend>
            <label className={styles["decorationChoice"]}>
              <input
                type="radio"
                name="comment-decoration"
                checked={decorationId === null}
                disabled={!autosave.appearance.data}
                onChange={() =>
                  void autosave.choose("comment_decoration", null)
                }
              />
              <span>
                <strong>التصميم الافتراضي</strong>
                <small>بطاقة Fury الأساسية من دون زخرفة.</small>
              </span>
              {decorationId === null ? <Check aria-hidden="true" /> : null}
            </label>
            {decorations.map((decoration, index) => {
              const disabled =
                decoration.availability !== "available" ||
                !autosave.appearance.data;
              return (
                <label
                  className={styles["decorationChoice"]}
                  data-tone={decoration.tone}
                  data-unavailable={disabled || undefined}
                  key={decoration.id}
                  ref={
                    index === decorations.length - 1
                      ? decorationInventory.tailRef
                      : undefined
                  }
                >
                  <input
                    type="radio"
                    name="comment-decoration"
                    value={decoration.id}
                    checked={decorationId === decoration.id}
                    disabled={disabled}
                    onChange={() =>
                      void autosave.choose("comment_decoration", decoration.id)
                    }
                  />
                  <span>
                    {decoration.thumbnail ? (
                      <AppearanceThumbnail
                        path={designRenditionPath(decoration, "thumbnail")}
                        size={36}
                        enabled={loadOptionThumbnails}
                      />
                    ) : null}
                    <strong>{decoration.label}</strong>
                    <small>{decoration.description}</small>
                    <em>
                      {decoration.availability === "available"
                        ? "متاح"
                        : "موقوف"}
                    </em>
                  </span>
                  {decorationId === decoration.id ? (
                    <Check aria-hidden="true" />
                  ) : null}
                </label>
              );
            })}
          </fieldset>
        )}
        <p className={styles["localNotice"]} role="status" aria-live="polite">
          {decorationStatus ??
            `زخرفة التعليق المختارة حاليًا: ${selectedDecorationName}.`}
        </p>
      </section>
    </>
  );
}
