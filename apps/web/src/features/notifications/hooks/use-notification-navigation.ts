"use client";

import type { Route } from "next";
import { useRouter } from "next/navigation";
import type { MouseEvent } from "react";

type Destination = Readonly<{
  id: string;
  href: string | null;
  unread: boolean;
}>;

export function useNotificationNavigation(
  markOne: (id: string) => Promise<boolean>,
  close: () => void,
) {
  const router = useRouter();
  return async (event: MouseEvent<HTMLAnchorElement>, item: Destination) => {
    if (item.href === null) {
      event.preventDefault();
      return;
    }
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
      return;
    event.preventDefault();
    if (item.unread && !(await markOne(item.id))) return;
    close();

    const destination = new URL(item.href, window.location.origin);
    if (destination.pathname === "/settings") {
      const section = destination.searchParams.get("section");
      if (
        section !== null &&
        window.location.pathname === destination.pathname &&
        window.location.search === destination.search
      ) {
        if (window.location.hash !== `#${section}`)
          window.location.hash = section;
        else
          document
            .getElementById(section)
            ?.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }
      router.push(item.href as Route, { scroll: false });
      return;
    }
    router.push(item.href as Route);
  };
}
