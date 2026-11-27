import { createRef } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { SearchBar } from "./SearchBar";

describe("SearchBar", () => {
  it("renders searchbox by default, forwards ref, and emits clear callback", () => {
    const inputRef = createRef<HTMLInputElement>();
    const onClear = vi.fn();

    render(
      <SearchBar
        ref={inputRef}
        label="ابحث داخل المكتبة"
        value="سولو"
        placeholder="اكتب عنوان العمل"
        onChange={vi.fn()}
        onClear={onClear}
        clearAriaLabel="مسح حقل البحث"
      />,
    );

    const input = screen.getByRole("searchbox", { name: "ابحث داخل المكتبة" });
    expect(inputRef.current).toBe(input);

    const clearBtn = screen.getByRole("button", { name: "مسح حقل البحث" });
    fireEvent.click(clearBtn);
    expect(onClear).toHaveBeenCalledTimes(1);
  });

  it("supports type='text' and error alert feedback", () => {
    render(
      <SearchBar
        type="text"
        aria-label="بحث في التعليقات"
        value=""
        error="نص البحث طويل جدًا"
        errorId="search-error"
        aria-invalid
        aria-describedby="search-error"
        onChange={vi.fn()}
      />,
    );

    const input = screen.getByRole("textbox", { name: "بحث في التعليقات" });
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("alert")).toHaveTextContent("نص البحث طويل جدًا");
  });
});
