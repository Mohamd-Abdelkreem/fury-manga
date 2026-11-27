"use client";

import React, { useState, type SyntheticEvent } from "react";
import { Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/Button/Button";
import { TextAreaInput, TextInput } from "@/components/ui/FormInput/FormInput";
import { SelectMenu } from "@/components/ui/SelectMenu/SelectMenu";
import { cn } from "@/lib/utils";
import { AdminMediaCandidatePicker } from "@/features/media/components/AdminMediaCandidatePicker";
import type {
  AdminGiftDesign,
  AdminGiftStatus,
  AdminGiftType,
} from "../../types/admin.types";
import { useAdminDialogFocus } from "../../hooks/use-admin-dialog-focus";
import styles from "./AdminGifts.module.css";

interface AdminGiftDialogProps {
  isOpen: boolean;
  onClose: () => void;
  gift?: AdminGiftDesign | undefined;
  onSave: (
    data: Omit<AdminGiftDesign, "id" | "createdAt" | "recipientCount">,
  ) => void;
}

const PRESET_COLORS = [
  { label: "مرجاني (Fury)", hex: "#ff4747", ring: "rgba(255, 71, 71, 0.24)" },
  { label: "ذهبي ملكي", hex: "#ffb300", ring: "rgba(255, 179, 0, 0.24)" },
  { label: "فضي ناصع", hex: "#d8d8d8", ring: "rgba(255, 255, 255, 0.2)" },
  { label: "أزرق سماوي", hex: "#38bdf8", ring: "rgba(56, 189, 248, 0.24)" },
  { label: "بنفسجي غامض", hex: "#c084fc", ring: "rgba(192, 132, 252, 0.24)" },
];

interface InnerFormProps {
  gift?: AdminGiftDesign | undefined;
  onClose: () => void;
  onSave: (
    data: Omit<AdminGiftDesign, "id" | "createdAt" | "recipientCount">,
  ) => void;
}

function GiftFormInner({ gift, onClose, onSave }: InnerFormProps) {
  const isEdit = gift !== undefined;

  const [name, setName] = useState(() => gift?.name ?? "");
  const [description, setDescription] = useState(() => gift?.description ?? "");
  const [type, setType] = useState<AdminGiftType>(
    () => gift?.type ?? "avatar_frame",
  );
  const [status, setStatus] = useState<AdminGiftStatus>(
    () => gift?.status ?? "active",
  );
  const [accentColor, setAccentColor] = useState(
    () => gift?.accentColor ?? "#ff4747",
  );
  const [ringColor, setRingColor] = useState(
    () => gift?.ringColor ?? "rgba(255, 71, 71, 0.24)",
  );
  const [tone, setTone] = useState<"ember" | "gold" | "midnight">(
    () => gift?.tone ?? "ember",
  );

  const [errors, setErrors] = useState<{
    name?: string | undefined;
    description?: string | undefined;
  }>({});

  const handleSubmit = (e: SyntheticEvent) => {
    e.preventDefault();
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

    onSave({
      name: name.trim(),
      description: description.trim(),
      type,
      status,
      accentColor,
      ringColor: type === "avatar_frame" ? ringColor : undefined,
      tone: type === "comment_decoration" ? tone : undefined,
    });
    onClose();
  };

  return (
    <form onSubmit={handleSubmit}>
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
          aria-label="إغلاق"
        >
          <X style={{ width: "1rem", height: "1rem" }} />
        </Button>
      </div>

      <div className={styles["modalBody"]}>
        <TextInput
          id="gift-name"
          type="text"
          label="اسم الهدية"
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
              setType(e.target.value as AdminGiftType);
            }}
            disabled={isEdit}
          >
            <option value="avatar_frame">إطار صورة شخصية</option>
            <option value="comment_decoration">زخرفة تعليق</option>
          </SelectMenu>

          <SelectMenu
            id="gift-status"
            label="حالة الهدية"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as AdminGiftStatus);
            }}
          >
            <option value="active">نشطة (متاحة للمنح)</option>
            <option value="disabled">معطلة مؤقتاً</option>
            <option value="archived">مؤرشفة</option>
          </SelectMenu>
        </div>

        <div className={styles["field"]}>
          <AdminMediaCandidatePicker
            mediaClass={
              type === "avatar_frame" ? "avatar_frame" : "comment_decoration"
            }
            label={
              type === "avatar_frame"
                ? "رفع صورة إطار مرشحة"
                : "رفع صورة زخرفة مرشحة"
            }
          />
        </div>

        {/* Accent Color Preset Selector */}
        <div className={styles["field"]}>
          <label className={styles["label"]}>اللون المميز (Accent Color)</label>
          <div className={styles["colorPresetsRow"]}>
            {PRESET_COLORS.map((preset) => (
              <button
                key={preset.hex}
                type="button"
                onClick={() => {
                  setAccentColor(preset.hex);
                  setRingColor(preset.ring);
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
            value={tone}
            onChange={(e) => {
              setTone(e.target.value as "ember" | "gold" | "midnight");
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
          onClick={() => {
            onClose();
          }}
        >
          إلغاء
        </Button>
        <Button type="submit" variant="primary" size="md">
          {isEdit ? "حفظ التعديلات" : "إنشاء التصميم"}
        </Button>
      </div>
    </form>
  );
}

export function AdminGiftDialog({
  isOpen,
  onClose,
  gift,
  onSave,
}: AdminGiftDialogProps) {
  const { dialogRef, onDialogKeyDown } = useAdminDialogFocus({
    isOpen,
    onClose,
  });

  if (!isOpen) return null;

  return (
    <div
      className={styles["modalBackdrop"]}
      onClick={() => {
        onClose();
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
        <GiftFormInner
          key={gift?.id ?? "new-gift"}
          gift={gift}
          onClose={onClose}
          onSave={onSave}
        />
      </div>
    </div>
  );
}
