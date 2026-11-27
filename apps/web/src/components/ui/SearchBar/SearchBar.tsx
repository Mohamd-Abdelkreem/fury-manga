import { Search, X } from "lucide-react";
import { useId, type ComponentProps, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import styles from "./SearchBar.module.css";

export interface SearchBarProps extends Omit<
  ComponentProps<"input">,
  "size" | "type"
> {
  type?: "search" | "text" | undefined;
  label?: ReactNode | undefined;
  labelPlacement?: "stacked" | "srOnly" | "none" | undefined;
  size?: "md" | "sm" | undefined;
  onClear?: (() => void) | undefined;
  clearAriaLabel?: string | undefined;
  hint?: ReactNode | undefined;
  error?: ReactNode | undefined;
  errorId?: string | undefined;
  containerClassName?: string | undefined;
  inputClassName?: string | undefined;
}

/**
 * Reusable Fury search field with unified height, Cairo typography, start icon, and optional clear button.
 */
export function SearchBar({
  id,
  type = "search",
  label,
  labelPlacement = label !== undefined ? "stacked" : "none",
  size = "md",
  value,
  onClear,
  clearAriaLabel = "مسح البحث",
  hint,
  error,
  errorId,
  disabled = false,
  containerClassName,
  inputClassName,
  className,
  ...props
}: SearchBarProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const hasClearButton =
    onClear !== undefined &&
    value !== undefined &&
    String(value).length > 0 &&
    !disabled;

  return (
    <div className={cn(styles["field"], containerClassName)}>
      {label !== undefined && labelPlacement !== "none" ? (
        <label
          htmlFor={inputId}
          className={
            labelPlacement === "srOnly" ? styles["srOnly"] : styles["label"]
          }
        >
          {label}
        </label>
      ) : null}

      <div className={styles["inputWrap"]}>
        <Search className={styles["searchIcon"]} aria-hidden="true" />
        <input
          id={inputId}
          type={type}
          value={value}
          disabled={disabled}
          className={cn(
            styles["input"],
            size === "sm" ? styles["inputSizeSm"] : undefined,
            hasClearButton ? styles["inputWithClear"] : undefined,
            error !== undefined ? styles["inputInvalid"] : undefined,
            inputClassName,
            className,
          )}
          {...props}
        />
        {hasClearButton ? (
          <button
            type="button"
            className={styles["clearButton"]}
            onClick={onClear}
            aria-label={clearAriaLabel}
          >
            <X size={14} aria-hidden="true" />
          </button>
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
