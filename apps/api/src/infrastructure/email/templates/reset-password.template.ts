import { baseLayoutTemplate } from "./base-layout.template.js";
import { escapeHtml } from "./html-escape.js";

export const resetPasswordTemplate = (name: string, url: string): string =>
  baseLayoutTemplate({
    title: "إعادة تعيين كلمة المرور",
    previewText:
      "استخدم هذا الرابط الآمن لاختيار كلمة مرور جديدة لحسابك على فيوري.",
    bodyHtml: `<p style="margin:0 0 8px;color:#ff4747;font-family:'Cairo',Tahoma,Arial,sans-serif;font-size:12px;font-weight:800;line-height:1.4;">استعادة الحساب</p>
      <h1 style="margin:0 0 16px;color:#ffffff;font-family:'Cairo','Cairo Play',Tahoma,Arial,sans-serif;font-size:24px;font-weight:800;line-height:1.35;">اختر كلمة مرور جديدة</h1>
      <p style="margin:0 0 24px;color:#b9b9b9;font-family:'Cairo',Tahoma,Arial,sans-serif;font-size:15px;line-height:1.85;">مرحبًا <bdi dir="auto" style="color:#ffffff;font-weight:700;">${escapeHtml(name)}</bdi>، تلقّينا طلبًا لإعادة تعيين كلمة المرور الخاصة بحسابك على منصة فيوري. استخدم الزر الآمن أدناه لاختيار كلمة مرور جديدة والعودة لمتابعة القراءة.</p>
      <p style="margin:0 0 26px;">
        <a class="fury-cta" href="${escapeHtml(url)}" style="display:inline-block;border-radius:12px;background-color:#e02828;background-image:linear-gradient(135deg,#ff4747 0%,#e02828 100%);color:#ffffff;padding:14px 28px;text-decoration:none;font-family:'Cairo',Tahoma,Arial,sans-serif;font-size:15px;font-weight:700;line-height:1.4;box-shadow:0 4px 16px rgba(255,71,71,0.32);">إعادة تعيين كلمة المرور</a>
      </p>
      <div style="padding:14px 16px;border-radius:12px;background-color:#1a1a1a;border:1px solid #2a2a2a;">
        <p style="margin:0;color:#b9b9b9;font-family:'Cairo',Tahoma,Arial,sans-serif;font-size:13px;line-height:1.75;">إذا لم تطلب إعادة تعيين كلمة المرور، يمكنك تجاهل هذه الرسالة بأمان ولن يطرأ أي تغيير على حسابك.</p>
      </div>`,
  });
