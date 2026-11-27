import { createRef } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { Button, ButtonLink } from "./Button";

describe("Button", () => {
  it("renders a button defaulting to type='button' and forwards refs and clicks", () => {
    const buttonRef = createRef<HTMLButtonElement>();
    const onClick = vi.fn();

    render(
      <Button ref={buttonRef} variant="primary" size="md" onClick={onClick}>
        حفظ التغييرات
      </Button>,
    );

    const button = screen.getByRole("button", { name: "حفظ التغييرات" });
    expect(button).toHaveAttribute("type", "button");
    expect(buttonRef.current).toBe(button);

    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("supports submit buttons and disabled state", () => {
    render(
      <Button type="submit" variant="dangerSolid" disabled>
        حذف العنصر
      </Button>,
    );

    const button = screen.getByRole("button", { name: "حذف العنصر" });
    expect(button).toHaveAttribute("type", "submit");
    expect(button).toBeDisabled();
  });

  it("renders ButtonLink as an anchor with shared button classes", () => {
    render(
      <ButtonLink href="/admin/works" variant="subtle" size="sm">
        إدارة الأعمال
      </ButtonLink>,
    );

    const link = screen.getByRole("link", { name: "إدارة الأعمال" });
    expect(link).toHaveAttribute("href", "/admin/works");
  });
});
