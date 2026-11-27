import Link from "next/link";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";
import styles from "./Button.module.css";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "subtle"
  | "ghost"
  | "danger"
  | "dangerSolid"
  | "success";

export type ButtonSize = "md" | "sm" | "xs" | "icon" | "iconSm";

export interface ButtonStyleOptions {
  variant?: ButtonVariant | undefined;
  size?: ButtonSize | undefined;
  fullWidth?: boolean | undefined;
  active?: boolean | undefined;
  className?: string | undefined;
}

const VARIANT_CLASS: Record<ButtonVariant, string> = {
  primary: styles["variant-primary"] ?? "",
  secondary: styles["variant-secondary"] ?? "",
  subtle: styles["variant-subtle"] ?? "",
  ghost: styles["variant-ghost"] ?? "",
  danger: styles["variant-danger"] ?? "",
  dangerSolid: styles["variant-dangerSolid"] ?? "",
  success: styles["variant-success"] ?? "",
};

const SIZE_CLASS: Record<ButtonSize, string> = {
  md: styles["size-md"] ?? "",
  sm: styles["size-sm"] ?? "",
  xs: styles["size-xs"] ?? "",
  icon: styles["size-icon"] ?? "",
  iconSm: styles["size-iconSm"] ?? "",
};

/**
 * Builds the shared Fury button class string for `<button>`, `<Link>`, or `<label>` triggers.
 */
export function buttonClassName({
  variant = "secondary",
  size = "md",
  fullWidth = false,
  active = false,
  className,
}: ButtonStyleOptions = {}): string {
  return cn(
    styles["button"],
    VARIANT_CLASS[variant],
    SIZE_CLASS[size],
    fullWidth ? styles["fullWidth"] : undefined,
    active ? styles["active"] : undefined,
    className,
  );
}

export interface ButtonProps
  extends Omit<ComponentProps<"button">, "className">, ButtonStyleOptions {}

/**
 * Reusable Fury dashboard button primitive with consistent height, font, hover, and focus states.
 */
export function Button({
  variant = "secondary",
  size = "md",
  fullWidth = false,
  active = false,
  className,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonClassName({
        variant,
        size,
        fullWidth,
        active,
        className,
      })}
      {...props}
    />
  );
}

export interface ButtonLinkProps
  extends Omit<ComponentProps<typeof Link>, "className">, ButtonStyleOptions {}

/**
 * Reusable Next.js `<Link>` styled identically to the Fury `Button` primitive.
 */
export function ButtonLink({
  variant = "secondary",
  size = "md",
  fullWidth = false,
  active = false,
  className,
  ...props
}: ButtonLinkProps) {
  return (
    <Link
      className={buttonClassName({
        variant,
        size,
        fullWidth,
        active,
        className,
      })}
      {...props}
    />
  );
}
