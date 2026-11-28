"use client";

import { Bell } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useNotificationNavigation } from "@/features/notifications/hooks/use-notification-navigation";
import { AppearanceThumbnail } from "@/features/media/components/AppearanceThumbnail";
import { useNotifications } from "@/features/notifications/hooks/use-notifications";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/Button/Button";
import { cn } from "@/lib/utils";

import styles from "./workspace-shell.module.css";

export function WorkspaceNotifications() {
  const [isOpen, setIsOpen] = useState(false);
  const notices = useNotifications(isOpen);
  const navigateNotification = useNotificationNavigation(
    notices.markOne,
    () => {
      setIsOpen(false);
    },
  );
  const pathname = usePathname();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const unreadCount = notices.unreadCount ?? 0;

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setIsOpen(false);
        buttonRef.current?.focus();
      }
    };
    const handleClickOutside = (event: MouseEvent) => {
      if (
        wrapperRef.current &&
        !wrapperRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  return (
    <div className={styles["bellWrapper"]} ref={wrapperRef}>
      <Button
        ref={buttonRef}
        variant="secondary"
        size="icon"
        className={cn(styles["bellBtn"], isOpen && styles["bellBtnActive"])}
        aria-label={`الإشعارات${
          unreadCount > 0 ? `، ${String(unreadCount)} غير مقروءة` : ""
        }`}
        aria-expanded={isOpen}
        aria-controls="workspace-notifications"
        onClick={() => {
          setIsOpen((prev) => !prev);
        }}
      >
        <Bell size={18} aria-hidden="true" />
        {unreadCount > 0 && <span className={styles["pulseDot"]} />}
      </Button>

      {isOpen && (
        <div
          id="workspace-notifications"
          className={styles["notificationsDropdown"]}
          role="region"
          aria-label="قائمة الإشعارات"
        >
          <div className={styles["notificationsHeader"]}>
            <span className={styles["notificationsTitle"]}>
              {notices.failed
                ? "تعذّر تحديث الإشعارات. افتح القائمة مجددًا."
                : `الإشعارات (${notices.unreadCount === undefined ? "—" : String(notices.unreadCount)})`}
            </span>
            {unreadCount > 0 && (
              <Button
                variant="subtle"
                size="xs"
                className={styles["markAllBtn"]}
                disabled={!notices.hasCutoff}
                onClick={() => void notices.markAll()}
              >
                تحديد الكل كمقروء
              </Button>
            )}
          </div>

          <div
            className={styles["notificationsList"]}
            onScroll={(event) => {
              notices.loadMore(event.currentTarget);
            }}
          >
            {notices.items.length === 0 ? (
              <div className={styles["noNotifications"]}>
                {notices.failed
                  ? "تعذّر تحميل الإشعارات."
                  : notices.pending
                    ? "جارٍ تحميل الإشعارات."
                    : "لا توجد إشعارات جديدة حالياً"}
              </div>
            ) : (
              notices.items.map((item) => (
                <Link
                  key={item.id}
                  href={(item.href ?? pathname) as Route}
                  aria-disabled={item.href === null || undefined}
                  className={cn(
                    styles["notificationItem"],
                    item.unread && styles["notificationItemUnread"],
                  )}
                  onClick={(event) => void navigateNotification(event, item)}
                >
                  <div className={styles["notificationHeaderRow"]}>
                    <span className={styles["notificationTypeBadge"]}>
                      {item.typeLabel}
                    </span>
                    <span className={styles["notificationTime"]}>
                      {item.time}
                    </span>
                  </div>
                  <p className={styles["notificationText"]}>
                    {item.thumbnail ? (
                      <AppearanceThumbnail path={item.thumbnail} size={28} />
                    ) : null}
                    {item.text}
                  </p>
                </Link>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
