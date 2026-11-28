import { ImagePlus, Upload } from "lucide-react";
import type { ChangeEventHandler, ComponentProps, ReactNode, Ref } from "react";
import { buttonClassName } from "@/components/ui/Button/Button";
import { cn } from "@/lib/utils";
import styles from "./FileUpload.module.css";

export interface FileUploadControlProps {
  inputId: string;
  label: string;
  accept?: string | undefined;
  ariaDescribedBy?: string | undefined;
  disabled?: boolean | undefined;
  multiple?: boolean | undefined;
  onChange: ChangeEventHandler<HTMLInputElement>;
  inputRef?: Ref<HTMLInputElement> | undefined;
  variant?: "dropzone" | "button" | undefined;
  hint?: ReactNode | undefined;
  triggerLabel?: ReactNode | undefined;
  secondaryActions?: ReactNode | undefined;
  className?: string | undefined;
}

/**
 * Reusable Fury file input trigger keeping `.visuallyHiddenInput` (`sr-only`) focusable for keyboard and tests.
 */
export function FileUploadControl({
  inputId,
  label,
  accept,
  ariaDescribedBy,
  disabled = false,
  multiple = false,
  onChange,
  inputRef,
  variant = "dropzone",
  hint,
  triggerLabel = "اختيار ملف",
  secondaryActions,
  className,
}: FileUploadControlProps) {
  const content = (
    <>
      <input
        {...(inputRef !== undefined ? { ref: inputRef } : {})}
        id={inputId}
        type="file"
        {...(accept !== undefined ? { accept } : {})}
        {...(ariaDescribedBy !== undefined
          ? { "aria-describedby": ariaDescribedBy }
          : {})}
        disabled={disabled}
        multiple={multiple}
        onChange={onChange}
        className={cn("sr-only", styles["visuallyHiddenInput"])}
      />

      {variant === "dropzone" ? (
        <div aria-disabled={disabled} className={styles["dropzoneLabel"]}>
          <span className={styles["dropzoneMeta"]}>
            <span className={styles["dropzoneIcon"]} aria-hidden="true">
              <ImagePlus size={18} />
            </span>
            <span className={styles["dropzoneText"]}>
              <label htmlFor={inputId} className={styles["dropzoneTitle"]}>
                {label}
              </label>
              {hint !== undefined ? (
                <span className={styles["dropzoneHint"]}>{hint}</span>
              ) : null}
            </span>
          </span>
          <span className={styles["dropzoneCta"]} aria-hidden="true">
            <Upload size={15} />
            <span>{triggerLabel}</span>
          </span>
        </div>
      ) : (
        <div className={styles["compactTriggerRow"]}>
          <label
            htmlFor={inputId}
            aria-disabled={disabled}
            className={buttonClassName({
              variant: "primary",
              size: "md",
              className: styles["compactTriggerLabel"],
            })}
          >
            <Upload size={16} aria-hidden="true" />
            <span>{label}</span>
          </label>
          {secondaryActions}
        </div>
      )}
    </>
  );

  return className !== undefined ? (
    <div className={className}>{content}</div>
  ) : (
    content
  );
}

export interface FileUploadFeedbackProps extends ComponentProps<"div"> {
  tone: "status" | "error";
  actions?: ReactNode | undefined;
}

/**
 * Styled live-region banner for upload progress, retry prompts, and validation errors.
 */
export function FileUploadFeedback({
  tone,
  actions,
  className,
  children,
  ...props
}: FileUploadFeedbackProps) {
  return (
    <div
      className={cn(
        styles["feedbackBanner"],
        tone === "error" ? styles["feedbackError"] : styles["feedbackStatus"],
        className,
      )}
      {...props}
    >
      <div className={styles["feedbackMessage"]}>{children}</div>
      {actions !== undefined ? (
        <div className={styles["feedbackActions"]}>{actions}</div>
      ) : null}
    </div>
  );
}

/**
 * Shared dark container card used to wrap an upload control, preview, feedback, and saved assets.
 */
export function FileUploadCard({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn(styles["card"], className)} {...props} />;
}

export { styles as fileUploadStyles };
