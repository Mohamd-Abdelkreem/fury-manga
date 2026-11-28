"use client";

import { useEffect, useState } from "react";

export const useRenditionVisibility = <ElementType extends HTMLElement>() => {
  const [element, ref] = useState<ElementType | null>(null);
  const [visibleElement, setVisible] = useState<ElementType | null>(null);
  useEffect(() => {
    if (!element || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => {
      setVisible(entry?.isIntersecting ? element : null);
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, [element]);
  return {
    ref,
    visible:
      element !== null &&
      (typeof IntersectionObserver === "undefined" ||
        visibleElement === element),
  };
};
