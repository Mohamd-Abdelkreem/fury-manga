"use client";

import { useEffect, useState } from "react";

export const useRenditionBox = <ElementType extends HTMLElement>(
  fallback: number,
) => {
  const [element, ref] = useState<ElementType | null>(null);
  const [measured, setMeasured] = useState<{
    element: ElementType;
    width: number;
  }>();
  useEffect(() => {
    if (!element) return;
    const measure = () => {
      const width = Math.floor(element.clientWidth);
      if (width > 0) setMeasured({ element, width });
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, [element]);
  return {
    ref,
    width: measured?.element === element ? measured.width : fallback,
  };
};
