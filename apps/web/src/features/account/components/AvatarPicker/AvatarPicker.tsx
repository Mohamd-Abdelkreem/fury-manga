"use client";

import { MEDIA_SOURCE_BYTE_LIMITS } from "@fury/contracts";
import { RotateCcw, UserRound } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState, type ChangeEvent } from "react";

import { Button } from "@/components/ui/Button/Button";
import { FileUploadControl } from "@/components/ui/FileUpload/FileUpload";
import { useSession } from "@/features/auth/hooks/auth.hooks";
import {
  personalScopeKey,
  usePersonalScope,
} from "@/features/auth/hooks/use-personal-scope";
import { avatarRenditionPath } from "@/features/account/model/appearance-renditions";
import { useAvatarBinding } from "@/features/account/hooks/use-avatar-binding";
import { useAppearanceResource } from "@/features/media/hooks/use-appearance-resource";
import { useAvatarMediaCandidate } from "@/features/media/hooks/media.hooks";

import styles from "./AvatarPicker.module.css";

const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_AVATAR_BYTES = MEDIA_SOURCE_BYTE_LIMITS.user_avatar;

const mediaErrorMessage = (code: string | null): string | null => {
  switch (code) {
    case "MEDIA_UNSUPPORTED_TYPE":
      return "اختر صورة بصيغة JPG أو PNG أو WebP متوافقة مع محتواها.";
    case "MEDIA_LIMIT_EXCEEDED":
      return "تجاوزت الصورة حد الحجم أو الأبعاد المسموح به.";
    case "MEDIA_INVALID_FILE":
      return "تعذر قبول الصورة. تحقق من سلامتها وأبعادها ثم حاول مجددًا.";
    case "FORBIDDEN":
    case "UNAUTHORIZED":
      return "انتهت صلاحية الوصول. سجّل الدخول مجددًا قبل رفع الصورة.";
    case "UPLOAD_ATTEMPT_CONFLICT":
      return "تعارضت محاولة الرفع. اختر الملف مجددًا لبدء محاولة جديدة.";
    case "NOT_FOUND":
      return "لم تصل محاولة الرفع إلى الخادم. أعد رفع الصورة المختارة.";
    case "UPLOAD_INCOMPLETE":
    case "MEDIA_UNAVAILABLE":
      return "تعذر تأكيد نتيجة الرفع. أعد التحقق أو حاول مرة أخرى.";
    default:
      return code === null ? null : "تعذر إكمال طلب الصورة. حاول مرة أخرى.";
  }
};

export function AvatarPicker() {
  const scope = usePersonalScope();
  return <AccountAvatarPicker key={personalScopeKey(scope)} />;
}

function AccountAvatarPicker() {
  const user = useSession().data?.user ?? null;
  const candidate = useAvatarMediaCandidate();
  const binding = useAvatarBinding();
  const avatar = binding.data?.avatar;
  const confirmedUrl = useAppearanceResource(
    avatar?.assetId && binding.data?.avatarRendition
      ? avatarRenditionPath(avatar.version, "display")
      : null,
  );
  const attempted = useRef("");
  const assetId =
    candidate.state.phase === "accepted" ? candidate.state.assetId : null;
  const { save, owner } = binding;
  const feedback =
    binding.feedback?.target === assetId ? binding.feedback : null;
  useEffect(() => {
    if (!assetId || owner === "anonymous") return;
    const identity = owner + ":" + assetId;
    if (attempted.current === identity) return;
    attempted.current = identity;
    void save(assetId);
  }, [assetId, owner, save]);
  const [fileName, setFileName] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const statusRef = useRef<HTMLParagraphElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const busy =
    candidate.state.phase === "uploading" ||
    candidate.state.phase === "processing" ||
    candidate.state.phase === "pending" ||
    feedback?.phase === "saving";
  const previewUrl =
    feedback?.phase === "error" || feedback?.phase === "confirmed"
      ? (confirmedUrl ??
        (feedback.phase === "confirmed" && avatar?.assetId === assetId
          ? candidate.state.previewUrl
          : null))
      : (candidate.state.previewUrl ?? confirmedUrl);
  const error = !candidate.available
    ? "يلزم حساب نشط وموثق لرفع صورة الحساب."
    : (localError ??
      feedback?.message ??
      mediaErrorMessage(candidate.state.errorCode));

  useEffect(() => {
    if (error !== null) {
      errorRef.current?.focus();
    } else if (
      candidate.state.phase === "accepted" ||
      candidate.state.phase === "pending"
    ) {
      statusRef.current?.focus();
    }
  }, [candidate.state.phase, error]);

  const chooseAvatar = (event: ChangeEvent<HTMLInputElement>): void => {
    const file = event.target.files?.[0];
    setLocalError(null);
    if (file === undefined) return;
    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      setLocalError("اختر صورة بصيغة JPG أو PNG أو WebP.");
      event.target.value = "";
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setLocalError("يجب ألا يتجاوز حجم الصورة 4 ميجابايت.");
      event.target.value = "";
      return;
    }
    binding.resetFeedback();
    setFileName(file.name);
    void candidate.select(file);
  };

  const resetAvatar = (): void => {
    setFileName(null);
    setLocalError(null);
    if (inputRef.current !== null) inputRef.current.value = "";
    candidate.clear();
    void save(null);
    inputRef.current?.focus();
  };

  const status = (() => {
    if (feedback?.phase === "saving")
      return "جارٍ حفظ صورة الحساب. المعاينة مؤقتة.";
    if (
      feedback?.phase === "confirmed" &&
      (assetId === feedback.target || feedback.target === null)
    )
      return feedback.target === null
        ? "أُزيلت صورة الحساب."
        : "تم حفظ صورة الحساب.";
    switch (candidate.state.phase) {
      case "uploading":
        return `جارٍ رفع ${fileName ?? "الصورة"} (${String(candidate.state.progress)}٪). المعاينة مؤقتة.`;
      case "processing":
        return "اكتمل نقل الملف. يعالج الخادم الصورة الآن، ولم تُحفظ بعد.";
      case "pending":
        return "لم تصل نتيجة نهائية بعد. الصورة غير محفوظة حاليًا.";
      case "accepted":
        return "اكتمل رفع الصورة. جارٍ التحقق من حفظها للحساب.";
      case "error":
        return "لم تُحفظ الصورة الجديدة.";
      default:
        return candidate.available
          ? "لم تختر صورة جديدة."
          : "رفع صورة الحساب غير متاح لهذه الجلسة.";
    }
  })();

  return (
    <section className={styles["picker"]} aria-labelledby="avatar-picker-title">
      <div className={styles["preview"]}>
        {previewUrl === null ? (
          <span aria-hidden="true">
            {user?.fullName.slice(0, 1).toLocaleUpperCase("ar") ?? (
              <UserRound />
            )}
          </span>
        ) : (
          <Image
            src={previewUrl}
            alt={
              candidate.state.previewKind === "temporary" &&
              candidate.state.previewUrl === previewUrl &&
              feedback?.phase !== "confirmed"
                ? "معاينة مؤقتة لصورة الحساب"
                : "معاينة الصورة المرفوعة"
            }
            fill
            unoptimized
            sizes="112px"
          />
        )}
      </div>
      <div className={styles["content"]}>
        <div>
          <p className="eyebrow">صورة الحساب</p>
          <h3 id="avatar-picker-title">صورة الحساب</h3>
          <p>ارفع صورة خاصة لمعاينتها هنا.</p>
        </div>
        <div className={styles["actions"]}>
          <FileUploadControl
            inputId="avatar-upload"
            inputRef={inputRef}
            label="اختيار صورة"
            accept="image/jpeg,image/png,image/webp"
            ariaDescribedBy="avatar-upload-hint avatar-upload-status"
            disabled={!candidate.available || busy}
            onChange={chooseAvatar}
            variant="button"
            secondaryActions={
              <>
                <Button
                  variant="secondary"
                  size="md"
                  onClick={resetAvatar}
                  disabled={(previewUrl === null && !avatar?.assetId) || busy}
                >
                  <RotateCcw aria-hidden="true" />
                  إزالة الصورة المختارة
                </Button>
                {candidate.state.phase === "pending" ||
                feedback?.phase === "error" ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      void (feedback?.phase === "error"
                        ? save(feedback.target, true)
                        : candidate.checkAttempt())
                    }
                  >
                    التحقق من نتيجة الرفع
                  </Button>
                ) : null}
                {candidate.state.phase === "error" &&
                candidate.state.retryMode !== null ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => void candidate.retry()}
                  >
                    {candidate.state.retryMode === "check_attempt"
                      ? "التحقق من المحاولة مجددًا"
                      : "إعادة رفع الصورة المختارة"}
                  </Button>
                ) : null}
                {candidate.state.phase === "uploading" ||
                candidate.state.phase === "processing" ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={candidate.cancel}
                  >
                    إلغاء الرفع
                  </Button>
                ) : null}
              </>
            }
          />
        </div>
        <small id="avatar-upload-hint">
          JPG أو PNG أو WebP، بحد أقصى 4 ميجابايت.
        </small>
        <p
          ref={statusRef}
          id="avatar-upload-status"
          className={styles["status"]}
          role="status"
          aria-live="polite"
          aria-atomic="true"
          tabIndex={-1}
        >
          {status}
        </p>
        {error === null ? null : (
          <p
            ref={errorRef}
            className="form-notice form-notice--error"
            role="alert"
            tabIndex={-1}
          >
            {error}
          </p>
        )}
      </div>
    </section>
  );
}
