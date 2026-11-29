"use client";

import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "@/shared/hooks/use-reduced-motion";

export function useHomeHorizontalScroll<Element extends HTMLElement>(
  items: readonly unknown[],
  distance?: number,
) {
  const scroller = useRef<Element>(null);
  const reducedMotion = useReducedMotion();
  const [reach, setReach] = useState({ previous: false, next: false });
  useEffect(() => {
    const element = scroller.current;
    if (element === null) return;
    const measure = () => {
      // RTL scrollLeft starts at zero and decreases toward the end.
      const offset = -element.scrollLeft;
      const remaining = element.scrollWidth - element.clientWidth - offset;
      // Snap points can sit on the row's fractional inline padding.
      const previous = offset > 2;
      const next = remaining > 2;
      setReach((current) =>
        current.previous === previous && current.next === next
          ? current
          : { previous, next },
      );
    };
    const observer =
      typeof ResizeObserver === "undefined"
        ? undefined
        : new ResizeObserver(measure);
    observer?.observe(element);
    for (const child of element.children) observer?.observe(child);
    element.addEventListener("scroll", measure, { passive: true });
    measure();
    return () => {
      observer?.disconnect();
      element.removeEventListener("scroll", measure);
    };
  }, [items]);

  const scroll = (direction: 1 | -1) => {
    const element = scroller.current;
    if (element === null || !(direction === 1 ? reach.previous : reach.next))
      return;
    element.scrollBy({
      left: direction * (distance ?? element.clientWidth),
      behavior: reducedMotion ? "instant" : "smooth",
    });
  };
  return { scroller, reach, scroll };
}
