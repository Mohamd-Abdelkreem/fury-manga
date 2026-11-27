import React from "react";
import Link from "next/link";
import type { Route } from "next";
import type { LucideIcon } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/Button/Button";
import styles from "./AdminPageHeader.module.css";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export interface HeaderAction {
  label: string;
  href?: string;
  onClick?: () => void;
  icon?: LucideIcon;
}

interface AdminPageHeaderProps {
  breadcrumbs?: BreadcrumbItem[];
  title: string;
  description?: string;
  primaryAction?: HeaderAction;
  secondaryAction?: HeaderAction;
}

export function AdminPageHeader({
  breadcrumbs,
  title,
  description,
  primaryAction,
  secondaryAction,
}: AdminPageHeaderProps) {
  return (
    <header className={styles["headerCard"]}>
      <div className={styles["textSide"]}>
        {breadcrumbs && breadcrumbs.length > 0 ? (
          <nav aria-label="مسار التنقل" className={styles["breadcrumbs"]}>
            {breadcrumbs.map((crumb, idx) => {
              const isLast = idx === breadcrumbs.length - 1;
              return (
                <React.Fragment key={crumb.label}>
                  {crumb.href && !isLast ? (
                    <Link
                      href={crumb.href as Route}
                      className={styles["breadcrumbLink"]}
                    >
                      {crumb.label}
                    </Link>
                  ) : (
                    <span
                      className={
                        isLast
                          ? styles["breadcrumbCurrent"]
                          : styles["breadcrumbLink"]
                      }
                      aria-current={isLast ? "page" : undefined}
                    >
                      {crumb.label}
                    </span>
                  )}
                  {!isLast ? (
                    <span className={styles["separator"]} aria-hidden="true">
                      /
                    </span>
                  ) : null}
                </React.Fragment>
              );
            })}
          </nav>
        ) : null}

        <h1 className={styles["title"]}>{title}</h1>

        {description ? (
          <p className={styles["description"]}>{description}</p>
        ) : null}
      </div>

      {primaryAction || secondaryAction ? (
        <div className={styles["actionsSide"]}>
          {secondaryAction ? (
            secondaryAction.href ? (
              <ButtonLink
                href={secondaryAction.href as Route}
                variant="secondary"
                size="md"
              >
                {secondaryAction.icon ? (
                  <secondaryAction.icon
                    className={styles["btnIcon"]}
                    aria-hidden="true"
                  />
                ) : null}
                <span>{secondaryAction.label}</span>
              </ButtonLink>
            ) : (
              <Button
                variant="secondary"
                size="md"
                onClick={secondaryAction.onClick}
              >
                {secondaryAction.icon ? (
                  <secondaryAction.icon
                    className={styles["btnIcon"]}
                    aria-hidden="true"
                  />
                ) : null}
                <span>{secondaryAction.label}</span>
              </Button>
            )
          ) : null}

          {primaryAction ? (
            primaryAction.href ? (
              <ButtonLink
                href={primaryAction.href as Route}
                variant="primary"
                size="md"
              >
                {primaryAction.icon ? (
                  <primaryAction.icon
                    className={styles["btnIcon"]}
                    aria-hidden="true"
                  />
                ) : null}
                <span>{primaryAction.label}</span>
              </ButtonLink>
            ) : (
              <Button
                variant="primary"
                size="md"
                onClick={primaryAction.onClick}
              >
                {primaryAction.icon ? (
                  <primaryAction.icon
                    className={styles["btnIcon"]}
                    aria-hidden="true"
                  />
                ) : null}
                <span>{primaryAction.label}</span>
              </Button>
            )
          ) : null}
        </div>
      ) : null}
    </header>
  );
}
