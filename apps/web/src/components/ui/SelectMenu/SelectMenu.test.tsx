import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { SelectMenu } from "./SelectMenu";

describe("SelectMenu", () => {
  it("associates stacked label with native select and fires onChange", () => {
    const onChange = vi.fn();

    render(
      <SelectMenu
        id="story-status"
        label="حالة القصة"
        requiredMark
        value="ongoing"
        onChange={onChange}
      >
        <option value="ongoing">مستمرة</option>
        <option value="completed">مكتملة</option>
      </SelectMenu>,
    );

    const select = screen.getByLabelText("حالة القصة");
    fireEvent.change(select, { target: { value: "completed" } });
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it("supports inline label placement alongside aria-label", () => {
    render(
      <SelectMenu
        label="الترتيب:"
        labelPlacement="inline"
        aria-label="ترتيب الأعمال"
        value="updated"
        onChange={vi.fn()}
      >
        <option value="updated">الأحدث تحديثًا</option>
      </SelectMenu>,
    );

    expect(
      screen.getByRole("combobox", { name: "ترتيب الأعمال" }),
    ).toBeInTheDocument();
  });
});
