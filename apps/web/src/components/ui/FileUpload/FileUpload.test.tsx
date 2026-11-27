import { createRef } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import {
  FileUploadCard,
  FileUploadControl,
  FileUploadFeedback,
} from "./FileUpload";

describe("FileUpload", () => {
  it("keeps hidden file input focusable, labelled, and forwards selected files", () => {
    const inputRef = createRef<HTMLInputElement>();
    const onChange = vi.fn();

    render(
      <FileUploadCard>
        <FileUploadControl
          inputId="cover-upload"
          inputRef={inputRef}
          label="رفع غلاف جديد"
          accept="image/png,image/jpeg"
          onChange={onChange}
        />
      </FileUploadCard>,
    );

    const input = screen.getByLabelText("رفع غلاف جديد");
    expect(inputRef.current).toBe(input);
    input.focus();
    expect(input).toHaveFocus();

    const file = new File(["image"], "cover.png", { type: "image/png" });
    fireEvent.change(input, { target: { files: [file] } });
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it("disables the file input when disabled and renders feedback banners", () => {
    render(
      <>
        <FileUploadControl
          inputId="avatar-upload"
          label="اختيار صورة"
          disabled
          variant="button"
          onChange={vi.fn()}
        />
        <FileUploadFeedback tone="error" role="alert">
          فشل رفع الملف.
        </FileUploadFeedback>
      </>,
    );

    expect(screen.getByLabelText("اختيار صورة")).toBeDisabled();
    expect(screen.getByRole("alert")).toHaveTextContent("فشل رفع الملف.");
  });
});
