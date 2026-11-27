import { baseLayoutTemplate } from "./base-layout.template.js";
import { escapeHtml } from "./html-escape.js";

export const verifyEmailTemplate = (name: string, url: string): string =>
  baseLayoutTemplate({
    title: "تأكيد البريد الإلكتروني",
    previewText:
      "أكّد بريدك الإلكتروني لتفعيل حسابك على فيوري والبدء في القراءة.",
    bodyHtml: `<p style="margin:0 0 8px;color:#ff4747;font-family:'Cairo',Tahoma,Arial,sans-serif;font-size:12px;font-weight:800;line-height:1.4;">تأكيد البريد الإلكتروني</p>
      <h1 style="margin:0 0 16px;color:#ffffff;font-family:'Cairo','Cairo Play',Tahoma,Arial,sans-serif;font-size:24px;font-weight:800;line-height:1.35;">أكّد بريدك الإلكتروني</h1>
      <p style="margin:0 0 24px;color:#b9b9b9;font-family:'Cairo',Tahoma,Arial,sans-serif;font-size:15px;line-height:1.85;">مرحبًا <bdi dir="auto" style="color:#ffffff;font-weight:700;">${escapeHtml(name)}</bdi>، يسعدنا انضمامك إلى مجتمع فيوري! أكّد عنوان بريدك الإلكتروني الآن لتفعيل حسابك، ومتابعة أعمالك المفضلة من المانجا والمانهوا والروايات، والاحتفاظ بتقدمك في القراءة.</p>
      <p style="margin:0 0 26px;">
        <a class="fury-cta" href="${escapeHtml(url)}" style="display:inline-block;border-radius:12px;background-color:#e02828;background-image:linear-gradient(135deg,#ff4747 0%,#e02828 100%);color:#ffffff;padding:14px 28px;text-decoration:none;font-family:'Cairo',Tahoma,Arial,sans-serif;font-size:15px;font-weight:700;line-height:1.4;box-shadow:0 4px 16px rgba(255,71,71,0.32);">تأكيد البريد الإلكتروني</a>
      </p>
      <div style="padding:14px 16px;border-radius:12px;background-color:#1a1a1a;border:1px solid #2a2a2a;">
        <p style="margin:0;color:#b9b9b9;font-family:'Cairo',Tahoma,Arial,sans-serif;font-size:13px;line-height:1.75;">إذا لم تقم بإنشاء هذا الحساب على فيوري، يمكنك تجاهل هذه الرسالة بأمان ولن يتم تفعيل أي حساب.</p>
      </div>`,
  });
