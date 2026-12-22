import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { AdvertisementSlot } from "./AdvertisementSlot";

describe("AdvertisementSlot", () => {
  it.each(["home-banner", "catalog-banner"] as const)(
    "keeps %s and ad-block detection disabled until provider integration",
    (placement) => {
      const detector = vi.fn().mockResolvedValue("blocked");
      const { container } = render(
        <AdvertisementSlot placement={placement} detector={detector} />,
      );

      expect(container.querySelector("[data-ad-placement]")).toBeNull();
      expect(screen.queryByText("ساعد في دعم Fury")).not.toBeInTheDocument();
      expect(detector).not.toHaveBeenCalled();
    },
  );

  it("renders a labeled admin preview without starting ad-block detection", () => {
    const detector = vi.fn().mockResolvedValue("blocked");
    const { container } = render(
      <AdvertisementSlot placement="home-banner" preview detector={detector} />,
    );

    const slot = container.querySelector('[data-ad-placement="home-banner"]');
    const image = slot?.querySelector("img");
    if (image === undefined || image === null)
      throw new Error("Missing local preview asset");
    expect(new URL(image.src).origin).toBe(window.location.origin);
    expect(new URL(image.src).pathname).toBe(
      "/advertising/home-banner-preview.webp",
    );
    expect(image).toHaveAttribute("width", "728");
    expect(image).toHaveAttribute("height", "90");
    expect(screen.getByText("معاينة غير منشورة")).toBeInTheDocument();
    expect(detector).not.toHaveBeenCalled();
    fireEvent.error(image);
    expect(image).not.toBeInTheDocument();
    expect(slot).toBeInTheDocument();
    expect(screen.getByText("معاينة غير منشورة")).toBeInTheDocument();
  });
});
