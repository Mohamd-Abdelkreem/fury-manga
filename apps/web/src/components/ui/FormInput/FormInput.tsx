import { useId, type ComponentProps, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import styles from "./FormInput.module.css";

interface SharedFormFieldProps {
  label?: ReactNode | undefined;
  labelPlacement?: "stacked" | "srOnly" | "none" | undefined;
  requiredMark?: boolean | undefined;
  hint?: ReactNode | undefined;
  error?: ReactNode | undefined;
  errorId?: string | undefined;
  containerClassName?: string | undefined;
}

export interface TextInputProps
  extends Omit<ComponentProps<"input">, "size">, SharedFormFieldProps {
  size?: "md" | "sm" | undefined;
  startAdornment?: ReactNode | undefined;
  endAdornment?: ReactNode | undefined;
  inputClassName?: string | undefined;
}

/**
 * Reusable Fury single-line text/number/url input field with consistent height and alignment.
 */
export function TextInput({
  id,
  label,
  labelPlacement = label !== undefined ? "stacked" : "none",
  requiredMark = false,
  hint,
  error,
  errorId,
  size = "md",
  startAdornment,
  endAdornment,
  containerClassName,
  inputClassName,
  className,
  ...props
}: TextInputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;

  return (
    <div className={cn(styles["field"], containerClassName)}>
      {label !== undefined && labelPlacement !== "none" ? (
        labelPlacement === "srOnly" ? (
          <label htmlFor={inputId} className={styles["srOnly"]}>
            {label}
          </label>
        ) : (
          <div className={styles["labelRow"]}>
            <label htmlFor={inputId} className={styles["label"]}>
              {label}
            </label>
            {requiredMark ? (
              <span className={styles["requiredMark"]} aria-hidden="true">
                *
              </span>
            ) : null}
          </div>
        )
      ) : null}

      <div className={styles["controlWrap"]}>
        {startAdornment !== undefined ? (
          <span className={styles["startAdornment"]} aria-hidden="true">
            {startAdornment}
          </span>
        ) : null}
        <input
          id={inputId}
          className={cn(
            styles["input"],
            size === "sm" ? styles["inputSizeSm"] : undefined,
            startAdornment !== undefined
              ? styles["inputWithStartAdornment"]
              : undefined,
            endAdornment !== undefined
              ? styles["inputWithEndAdornment"]
              : undefined,
            error !== undefined ? styles["invalid"] : undefined,
            inputClassName,
            className,
          )}
          {...props}
        />
        {endAdornment !== undefined ? (
          <span className={styles["endAdornment"]}>{endAdornment}</span>
        ) : null}
      </div>

      {error !== undefined ? (
        <p
          {...(errorId !== undefined ? { id: errorId } : {})}
          className={styles["error"]}
          role="alert"
        >
          {error}
        </p>
      ) : hint !== undefined ? (
        <p className={styles["hint"]}>{hint}</p>
      ) : null}
    </div>
  );
}

export interface TextAreaInputProps
  extends ComponentProps<"textarea">, SharedFormFieldProps {
  textareaClassName?: string | undefined;
}

/**
 * Reusable Fury multi-line textarea field with unified typography, focus glow, and error feedback.
 */
export function TextAreaInput({
  id,
  label,
  labelPlacement = label !== undefined ? "stacked" : "none",
  requiredMark = false,
  hint,
  error,
  errorId,
  containerClassName,
  textareaClassName,
  className,
  ...props
}: TextAreaInputProps) {
  const generatedId = useId();
  const textareaId = id ?? generatedId;

  return (
    <div className={cn(styles["field"], containerClassName)}>
      {label !== undefined && labelPlacement !== "none" ? (
        labelPlacement === "srOnly" ? (
          <label htmlFor={textareaId} className={styles["srOnly"]}>
            {label}
          </label>
        ) : (
          <div className={styles["labelRow"]}>
            <label htmlFor={textareaId} className={styles["label"]}>
              {label}
            </label>
            {requiredMark ? (
              <span className={styles["requiredMark"]} aria-hidden="true">
                *
              </span>
            ) : null}
          </div>
        )
      ) : null}

      <textarea
        id={textareaId}
        className={cn(
          styles["textarea"],
          error !== undefined ? styles["invalid"] : undefined,
          textareaClassName,
          className,
        )}
        {...props}
      />

      {error !== undefined ? (
        <p
          {...(errorId !== undefined ? { id: errorId } : {})}
          className={styles["error"]}
          role="alert"
        >
          {error}
        </p>
      ) : hint !== undefined ? (
        <p className={styles["hint"]}>{hint}</p>
      ) : null}
    </div>
  );
}
