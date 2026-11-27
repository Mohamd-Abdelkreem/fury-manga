import { ChevronDown } from "lucide-react";
import { useId, type ComponentProps, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import styles from "./SelectMenu.module.css";

export interface SelectMenuProps extends Omit<
  ComponentProps<"select">,
  "size"
> {
  label?: ReactNode | undefined;
  labelPlacement?: "stacked" | "inline" | "srOnly" | "none" | undefined;
  labelIcon?: ReactNode | undefined;
  requiredMark?: boolean | undefined;
  size?: "md" | "sm" | undefined;
  fullWidth?: boolean | undefined;
  hint?: ReactNode | undefined;
  error?: ReactNode | undefined;
  errorId?: string | undefined;
  containerClassName?: string | undefined;
  selectClassName?: string | undefined;
}

/**
 * Reusable Fury dropdown selector with custom chevron, dark option surface, and inline/stacked label support.
 */
export function SelectMenu({
  id,
  label,
  labelPlacement = label !== undefined ? "stacked" : "none",
  labelIcon,
  requiredMark = false,
  size = "md",
  fullWidth = labelPlacement === "stacked",
  hint,
  error,
  errorId,
  containerClassName,
  selectClassName,
  className,
  children,
  ...props
}: SelectMenuProps) {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  const isInline = labelPlacement === "inline";

  const labelElement =
    label !== undefined && labelPlacement !== "none" ? (
      labelPlacement === "srOnly" ? (
        <label htmlFor={selectId} className={styles["srOnly"]}>
          {label}
        </label>
      ) : (
        <div className={isInline ? styles["inlineLabel"] : styles["labelRow"]}>
          {labelIcon}
          <label
            htmlFor={selectId}
            className={isInline ? styles["inlineLabel"] : styles["label"]}
          >
            {label}
          </label>
          {requiredMark ? (
            <span className={styles["requiredMark"]} aria-hidden="true">
              *
            </span>
          ) : null}
        </div>
      )
    ) : null;

  return (
    <div
      className={cn(
        isInline ? styles["inlineField"] : styles["field"],
        containerClassName,
      )}
    >
      {labelElement}

      <div
        className={cn(
          styles["controlWrap"],
          fullWidth ? styles["fullWidth"] : undefined,
        )}
      >
        <select
          id={selectId}
          className={cn(
            styles["select"],
            size === "sm" ? styles["selectSizeSm"] : undefined,
            error !== undefined ? styles["selectInvalid"] : undefined,
            selectClassName,
            className,
          )}
          {...props}
        >
          {children}
        </select>
        <ChevronDown className={styles["chevron"]} aria-hidden="true" />
      </div>

      {!isInline && error !== undefined ? (
        <p
          {...(errorId !== undefined ? { id: errorId } : {})}
          className={styles["error"]}
          role="alert"
        >
          {error}
        </p>
      ) : !isInline && hint !== undefined ? (
        <p className={styles["hint"]}>{hint}</p>
      ) : null}
    </div>
  );
}
