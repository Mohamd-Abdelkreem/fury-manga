import { createRef } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { TextAreaInput, TextInput } from "./FormInput";

describe("FormInput", () => {
  it("forwards ref on TextInput and renders validation alert with errorId", () => {
    const inputRef = createRef<HTMLInputElement>();

    render(
      <TextInput
        ref={inputRef}
        label="عنوان العمل"
        requiredMark
        value=""
        onChange={vi.fn()}
        error="العنوان مطلوب."
        errorId="title-err"
        aria-invalid
        aria-describedby="title-err"
      />,
    );

    const input = screen.getByLabelText("عنوان العمل");
    expect(inputRef.current).toBe(input);
    const alert = screen.getByRole("alert");
    expect(alert).toHaveAttribute("id", "title-err");
    expect(alert).toHaveTextContent("العنوان مطلوب.");
  });

  it("renders TextAreaInput with hint and change events", () => {
    const onChange = vi.fn();

    render(
      <TextAreaInput
        label="نبذة العمل"
        hint="يمكن حفظ المسودة دون نبذة مكتملة."
        value=""
        onChange={onChange}
      />,
    );

    const textarea = screen.getByLabelText("نبذة العمل");
    fireEvent.change(textarea, { target: { value: "قصة جديدة" } });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(
      screen.getByText("يمكن حفظ المسودة دون نبذة مكتملة."),
    ).toBeInTheDocument();
  });
});
