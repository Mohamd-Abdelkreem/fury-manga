import React from "react";
import type { Route } from "next";
import { AlertTriangle, CheckCircle, Info, X } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/Button/Button";
import { cn } from "@/lib/utils";
import styles from "./AdminNoticeBanner.module.css";

interface AdminNoticeBannerProps {
  title: string;
  description: string;
  variant?: "warning" | "info" | "success";
  actionLabel?: string;
  actionHref?: string;
  onAction?: () => void;
  onDismiss?: () => void;
}

export function AdminNoticeBanner({
  title,
  description,
  variant = "warning",
  actionLabel,
  actionHref,
  onAction,
  onDismiss,
}: AdminNoticeBannerProps) {
  const Icon =
    variant === "warning"
      ? AlertTriangle
      : variant === "success"
        ? CheckCircle
        : Info;

  const role = variant === "warning" ? "alert" : "status";

  return (
    <div
      className={cn(styles["banner"], styles[variant])}
      role={role}
      aria-live="polite"
    >
      <div className={styles["content"]}>
        <div className={styles["iconWrapper"]} aria-hidden="true">
          <Icon className={styles["icon"]} />
        </div>
        <div className={styles["textGroup"]}>
          <h4 className={styles["title"]}>{title}</h4>
          <p className={styles["description"]}>{description}</p>
        </div>
      </div>

      <div className={styles["actions"]}>
        {actionLabel !== undefined && actionHref !== undefined ? (
          <ButtonLink href={actionHref as Route} variant="primary" size="sm">
            {actionLabel}
          </ButtonLink>
        ) : null}

        {actionLabel !== undefined &&
        actionHref === undefined &&
        onAction !== undefined ? (
          <Button variant="primary" size="sm" onClick={onAction}>
            {actionLabel}
          </Button>
        ) : null}

        {onDismiss !== undefined ? (
          <Button
            variant="ghost"
            size="iconSm"
            onClick={onDismiss}
            className={styles["dismissBtn"]}
            aria-label="إغلاق التنبيه"
          >
            <X size={16} aria-hidden="true" />
          </Button>
        ) : null}
      </div>
    </div>
  );
}
