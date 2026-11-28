"use client";

import React, { useState, type SyntheticEvent } from "react";
import { Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/Button/Button";
import { TextAreaInput, TextInput } from "@/components/ui/FormInput/FormInput";
import { SelectMenu } from "@/components/ui/SelectMenu/SelectMenu";
import { cn } from "@/lib/utils";
import { AdminMediaCandidatePicker } from "@/features/media/components/AdminMediaCandidatePicker";
import {
  createGiftDesignCommandSchema,
  editGiftDesignInputSchema,
  giftStatusSchema,
  giftTypeSchema,
  giftToneSchema,
  type GiftDesignDto,
} from "@fury/contracts";
import {
  ContractRequestError,
  hasUncertainOutcome,
} from "@/services/api/contract-request";
import { useGiftDesign, useSaveGift } from "../../hooks/admin-gifts.hooks";
import { markerColor } from "../../model/admin-gifts";
import { AdminNoticeBanner } from "../AdminNoticeBanner/AdminNoticeBanner";
import { useAdminDialogFocus } from "../../hooks/use-admin-dialog-focus";
import styles from "./AdminGifts.module.css";

interface AdminGiftDialogProps {
  isOpen: boolean;
  onClose: () => void;
  giftId?: string | undefined;
  onSaved: (gift: GiftDesignDto) => void;
}

const PRESET_COLORS = [
  { label: "مرجاني (Fury)", hex: "#ff4747" },
  { label: "ذهبي ملكي", hex: "#ffb300" },
  { label: "فضي ناصع", hex: "#d8d8d8" },
  { label: "أزرق سماوي", hex: "#38bdf8" },
  { label: "بنفسجي غامض", hex: "#c084fc" },
];

function GiftFormInner({
  gift,
  reload,
  onClose,
  onSaved,
  onUnresolved,
}: {
  gift: GiftDesignDto | undefined;
  reload: () => Promise<GiftDesignDto | undefined>;
  onClose: () => void;
  onSaved: (gift: GiftDesignDto) => void;
  onUnresolved: (unresolved: boolean) => void;
}) {
  const isEdit = gift !== undefined;
  const [base, setBase] = useState(gift);
  const command = useSaveGift();
  const [name, setName] = useState(gift?.name ?? "");
  const [description, setDescription] = useState(gift?.description ?? "");
  const [type, setType] = useState(gift?.type ?? "avatar_frame");
  const [status, setStatus] = useState(gift?.status ?? "active");
  const [accentColor, setAccentColor] = useState(
    gift === undefined ? "#ff4747" : markerColor(gift),
  );
  const [assetId, setAssetId] = useState<string | null>(
    gift?.mediaAssetId ?? null,
  );
  const [tone, setTone] = useState(gift?.tone ?? "ember");
  const [failure, setFailure] = useState<string>();
  const [needsReview, setNeedsReview] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const locked = command.pending || command.uncertain || reviewing;
  const editable = base?.status !== "archived";

  const [errors, setErrors] = useState<{
    name?: string | undefined;
    description?: string | undefined;
  }>({});

  const handleSubmit = async (e: SyntheticEvent) => {
    e.preventDefault();
    if (assetId === null || command.pending || needsReview || !editable) return;
    const nextErrors: {
      name?: string | undefined;
      description?: string | undefined;
    } = {};
    if (!name.trim()) nextErrors.name = "يرجى كتابة اسم الهدية.";
    if (!description.trim()) nextErrors.description = "يرجى كتابة وصف للهدية.";
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const fields = {
      name,
      description,
      type,
      accentColor,
      mediaAssetId: assetId,
      tone: type === "comment_decoration" ? tone : null,
    };
    const create =
      base === undefined
        ? createGiftDesignCommandSchema.safeParse({
            ...fields,
            status,
            commandId: crypto.randomUUID(),
          }).data
        : undefined;
    const edit =
      base === undefined
        ? undefined
        : editGiftDesignInputSchema.safeParse({
            ...fields,
            targetStatus: status,
            expectedVersion: base.version,
          }).data;
    const request =
      create !== undefined
        ? { create }
        : base !== undefined && edit !== undefined
          ? { id: base.id, edit }
          : undefined;
    if (request === undefined) {
      setFailure("راجع الاسم والوصف ورمز اللون واختر وسيطًا مقبولًا.");
      return;
    }
    setFailure(undefined);
    onUnresolved(true);
    try {
      const saved = await command.save(request);
      onUnresolved(false);
      onSaved(saved);
      onClose();
    } catch (error) {
      const currentConflict =
        error instanceof ContractRequestError &&
        ["VERSION_CONFLICT", "GIFT_COMMAND_CONFLICT"].includes(error.code);
      if (
        error instanceof ContractRequestError &&
        error.code === "VERSION_CONFLICT"
      )
        setNeedsReview(true);
      onUnresolved(
        hasUncertainOutcome(error) || (command.uncertain && !currentConflict),
      );
      setFailure(
        error instanceof ContractRequestError &&
          error.code === "VERSION_CONFLICT"
          ? "تغيّر التصميم. أعد التحقق من أحدث نسخة ثم حاول حفظ مسودتك."
          : "تعذر تأكيد حفظ التصميم. أعد المحاولة للتحقق من هذه المحاولة.",
      );
    }
  };

  async function reconcile() {
    if (base === undefined || reviewing) return;
    setReviewing(true);
    try {
      const latest = await reload();
      if (
        latest === undefined ||
        latest.id !== base.id ||
        latest.version <= base.version ||
        latest.version !== gift?.version
      )
        return;
      setName((value) => (value === base.name ? latest.name : value));
      setDescription((value) =>
        value === base.description ? latest.description : value,
      );
      setStatus((value) => (value === base.status ? latest.status : value));
      setAccentColor((value) =>
        value === markerColor(base) ? markerColor(latest) : value,
      );
      setAssetId((value) =>
        value === base.mediaAssetId ? latest.mediaAssetId : value,
      );
      setTone((value) =>
        value === (base.tone ?? "ember") ? (latest.tone ?? "ember") : value,
      );
      setBase(latest);
      setNeedsReview(false);
      setFailure(
        latest.status === "archived"
          ? "أُرشف التصميم ولم يعد قابلاً للتعديل."
          : undefined,
      );
    } finally {
      setReviewing(false);
    }
  }

  return (
    <form
      onSubmit={(event) => {
        void handleSubmit(event);
      }}
    >
      <div className={styles["modalHeader"]}>
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <Sparkles
            style={{
              width: "1.25rem",
              height: "1.25rem",
              color: "var(--primary)",
            }}
          />
          <h3 id="gift-dialog-title" className={styles["modalTitle"]}>
            {isEdit ? `تعديل تصميم: ${gift.name}` : "إضافة تصميم هدية جديد"}
          </h3>
        </div>
        <Button
          variant="ghost"
          size="iconSm"
          onClick={() => {
            onClose();
          }}
          disabled={locked}
          aria-label="إغلاق"
        >
          <X style={{ width: "1rem", height: "1rem" }} />
        </Button>
      </div>

      <div className={styles["modalBody"]}>
        {failure !== undefined ? (
          <AdminNoticeBanner
            title="حفظ التصميم"
            description={
              needsReview &&
              gift !== undefined &&
              gift.version !== base?.version
                ? `${failure} النسخة المحفوظة: ${gift.name} — ${gift.description}`
                : failure
            }
            {...(needsReview && !reviewing
              ? {
                  actionLabel: "مراجعة أحدث نسخة",
                  onAction: () => {
                    void reconcile();
                  },
                }
              : {})}
          />
        ) : null}
        <TextInput
          id="gift-name"
          type="text"
          label="اسم الهدية"
          disabled={locked}
          value={name}
          onChange={(e) => {
            setName(e.target.value);
          }}
          placeholder="مثال: حلقة اللهب أو تاج الكهرمان"
          {...(errors.name !== undefined ? { error: errors.name } : {})}
        />

        <TextAreaInput
          id="gift-desc"
          label="وصف الهدية"
          style={{ minHeight: "75px" }}
          disabled={locked}
          value={description}
          onChange={(e) => {
            setDescription(e.target.value);
          }}
          placeholder="وصف مختصر لمظهر الهدية وأثرها الجمالي..."
          {...(errors.description !== undefined
            ? { error: errors.description }
            : {})}
        />

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: "1rem",
            alignItems: "start",
          }}
        >
          <SelectMenu
            id="gift-type"
            label="نوع الهدية"
            value={type}
            onChange={(e) => {
              setAssetId(null);
              setType(giftTypeSchema.parse(e.target.value));
            }}
            disabled={isEdit || locked}
          >
            <option value="avatar_frame">إطار صورة شخصية</option>
            <option value="comment_decoration">زخرفة تعليق</option>
          </SelectMenu>

          <SelectMenu
            id="gift-status"
            label="حالة الهدية"
            disabled={locked}
            value={status}
            onChange={(e) => {
              setStatus(giftStatusSchema.parse(e.target.value));
            }}
          >
            <option value="active">نشطة (متاحة للمنح)</option>
            <option value="disabled">معطلة مؤقتاً</option>
            {isEdit ? <option value="archived">مؤرشفة</option> : null}
          </SelectMenu>
        </div>

        <div className={styles["field"]}>
          <fieldset
            disabled={locked}
            style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}
          >
            <AdminMediaCandidatePicker
              key={`${type}:${base === undefined ? "new" : String(base.version)}`}
              mediaClass={type}
              initialAssetId={assetId}
              onCandidateStart={() => {
                setAssetId(null);
              }}
              onAssetSelected={setAssetId}
              label={
                type === "avatar_frame"
                  ? "رفع صورة إطار مرشحة"
                  : "رفع صورة زخرفة مرشحة"
              }
            />
          </fieldset>
        </div>

        {/* Accent Color Preset Selector */}
        <div className={styles["field"]}>
          <label className={styles["label"]}>اللون المميز (Accent Color)</label>
          <div className={styles["colorPresetsRow"]}>
            {PRESET_COLORS.map((preset) => (
              <button
                key={preset.hex}
                type="button"
                disabled={locked}
                onClick={() => {
                  setAccentColor(preset.hex);
                }}
                className={cn(
                  styles["colorBtn"],
                  accentColor === preset.hex && styles["colorBtnSelected"],
                )}
                style={{ backgroundColor: preset.hex }}
                title={preset.label}
                aria-label={preset.label}
              />
            ))}
            <TextInput
              type="text"
              size="sm"
              style={{ width: "110px" }}
              disabled={locked}
              value={accentColor}
              onChange={(e) => {
                setAccentColor(e.target.value);
              }}
              placeholder="#hex"
              aria-label="رمز اللون المميز"
            />
          </div>
        </div>

        {type === "comment_decoration" && (
          <SelectMenu
            id="comment-tone"
            label="نبرة الزخرفة (Tone)"
            disabled={locked}
            value={tone}
            onChange={(e) => {
              setTone(giftToneSchema.parse(e.target.value));
            }}
          >
            <option value="ember">جمر (Ember - أحمر دافئ)</option>
            <option value="gold">ذهب (Gold - ذهبي فاخر)</option>
            <option value="midnight">منتصف الليل (Midnight - فضي داكن)</option>
          </SelectMenu>
        )}
      </div>

      <div className={styles["modalFooter"]}>
        <Button
          variant="secondary"
          size="md"
          disabled={locked}
          onClick={() => {
            onClose();
          }}
        >
          إلغاء
        </Button>
        <Button
          type="submit"
          variant="primary"
          size="md"
          disabled={
            assetId === null || command.pending || needsReview || !editable
          }
        >
          {isEdit ? "حفظ التعديلات" : "إنشاء التصميم"}
        </Button>
      </div>
    </form>
  );
}

export function AdminGiftDialog({
  isOpen,
  onClose,
  giftId,
  onSaved,
}: AdminGiftDialogProps) {
  const [unresolved, setUnresolved] = useState(false);
  const closeWhenSettled = () => {
    if (!unresolved) onClose();
  };
  const { dialogRef, onDialogKeyDown } = useAdminDialogFocus({
    isOpen,
    onClose: closeWhenSettled,
  });

  const detail = useGiftDesign(giftId);
  if (!isOpen) return null;

  return (
    <div
      className={styles["modalBackdrop"]}
      onClick={() => {
        closeWhenSettled();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="gift-dialog-title"
    >
      <div
        ref={dialogRef}
        className={styles["modalContent"]}
        onKeyDown={onDialogKeyDown}
        tabIndex={-1}
        onClick={(e) => {
          e.stopPropagation();
        }}
      >
        {giftId !== undefined && detail.isError && detail.data === undefined ? (
          <AdminNoticeBanner
            title="تعذر تحميل التصميم"
            description="أعد المحاولة لعرض التصميم المحفوظ."
            actionLabel="إعادة المحاولة"
            onAction={() => {
              void detail.refetch();
            }}
          />
        ) : giftId !== undefined && detail.data === undefined ? (
          <p role="status">جارٍ تحميل التصميم…</p>
        ) : (
          <GiftFormInner
            key={giftId ?? "new-gift"}
            gift={detail.data}
            reload={async () => {
              const result = await detail.refetch();
              return result.isSuccess ? result.data : undefined;
            }}
            onClose={onClose}
            onSaved={onSaved}
            onUnresolved={setUnresolved}
          />
        )}
      </div>
    </div>
  );
}
