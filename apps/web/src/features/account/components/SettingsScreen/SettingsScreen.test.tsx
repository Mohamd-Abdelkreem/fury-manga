import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { SettingsScreen } from "./SettingsScreen";

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(window.location.search),
}));

vi.mock("@/features/users/components/profile-form", () => ({
  ProfileForm: () => <div>نموذج اسم العرض</div>,
}));
vi.mock("@/features/account/components/AvatarPicker/AvatarPicker", () => ({
  AvatarPicker: () => <div>معاينة الصورة المحلية</div>,
}));
vi.mock(
  "@/features/account/components/AppearanceSettings/AppearanceSettings",
  () => ({
    AppearanceSettings: () => (
      <>
        <section id="avatar-frame">اختيار إطار الصورة</section>
        <section id="comment-decoration">اختيار زخرفة التعليق</section>
      </>
    ),
  }),
);
vi.mock("../password-form", () => ({
  PasswordForm: () => <div>نموذج تغيير كلمة المرور</div>,
}));
vi.mock("../session-controls", () => ({
  SessionControls: () => <div>تسجيل خروج هذه الجلسة وكل الجلسات</div>,
}));

describe("SettingsScreen", () => {
  beforeEach(() => {
    window.history.replaceState({}, "", "/settings");
    Element.prototype.scrollIntoView = vi.fn();
  });

  it("exposes keyboard-native deep links and keeps account security controls mounted", () => {
    render(<SettingsScreen />);

    expect(screen.getByRole("link", { name: /الحساب/ })).toHaveAttribute(
      "href",
      "#account",
    );
    expect(screen.getByRole("link", { name: /الأمان/ })).toHaveAttribute(
      "href",
      "#security",
    );
    expect(screen.getByRole("link", { name: /إطار الصورة/ })).toHaveAttribute(
      "href",
      "#avatar-frame",
    );
    expect(screen.getByRole("link", { name: /زخرفة التعليق/ })).toHaveAttribute(
      "href",
      "#comment-decoration",
    );
    expect(screen.getByText("نموذج تغيير كلمة المرور")).toBeInTheDocument();
    expect(
      screen.getByText("تسجيل خروج هذه الجلسة وكل الجلسات"),
    ).toBeInTheDocument();
  });

  it("handles deep-linking query param on mount", () => {
    const scrollIntoViewMock = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoViewMock;
    window.history.replaceState({}, "", "/settings?section=avatar-frames");
    render(<SettingsScreen />);

    expect(scrollIntoViewMock).toHaveBeenCalledWith({
      behavior: "smooth",
      block: "start",
    });
  });
  it("selects and scrolls to a new settings destination while the screen stays mounted", () => {
    const visits: string[] = [];
    Element.prototype.scrollIntoView = vi.fn(function (this: HTMLElement) {
      visits.push(this.id);
    });
    const view = render(<SettingsScreen />);
    window.history.replaceState({}, "", "/settings?section=comment-decoration");
    view.rerender(<SettingsScreen />);
    expect(screen.getByRole("link", { name: "زخرفة التعليق" })).toHaveAttribute(
      "aria-current",
      "location",
    );
    window.history.replaceState({}, "", "/settings?section=avatar-frame");
    view.rerender(<SettingsScreen />);
    expect(screen.getByRole("link", { name: "إطار الصورة" })).toHaveAttribute(
      "aria-current",
      "location",
    );
    expect(visits).toEqual(["comment-decoration", "avatar-frame"]);
  });
});
