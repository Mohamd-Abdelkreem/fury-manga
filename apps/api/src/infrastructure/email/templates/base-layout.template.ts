import { escapeHtml } from "./html-escape.js";

export const baseLayoutTemplate = (input: {
  title: string;
  previewText: string;
  bodyHtml: string;
}): string => `<!doctype html>
<html lang="ar" dir="rtl">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="color-scheme" content="dark">
    <meta name="supported-color-schemes" content="dark">
    <title>${escapeHtml(input.title)} | Fury</title>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@300;400;500;600;700;800;900&family=Cairo+Play:wght@300;400;500;600;700;800&family=Poppins:wght@300;400;500;600;700;800;900&display=swap" rel="stylesheet">
    <style>
      @import url("https://fonts.googleapis.com/css2?family=Cairo:wght@300;400;500;600;700;800;900&family=Cairo+Play:wght@300;400;500;600;700;800&family=Poppins:wght@300;400;500;600;700;800;900&display=swap");
      .fury-cta:hover {
        filter: brightness(1.06);
      }
      @media only screen and (max-width: 600px) {
        .fury-outer-pad {
          padding: 20px 12px !important;
        }
        .fury-header-pad {
          padding: 20px 20px !important;
        }
        .fury-body-pad {
          padding: 28px 20px !important;
        }
        .fury-footer-pad {
          padding: 22px 20px !important;
        }
      }
    </style>
  </head>
  <body style="margin:0;padding:0;background-color:#1f1f1f;color:#ffffff;font-family:'Cairo','Cairo Play',Tahoma,Arial,sans-serif;direction:rtl;-webkit-font-smoothing:antialiased;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${escapeHtml(input.previewText)}</div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" dir="rtl" class="fury-outer-pad" style="padding:40px 16px;background-color:#1f1f1f;background-image:radial-gradient(circle at 20% 20%,rgba(255,71,71,0.10) 0%,rgba(31,31,31,0) 48%),radial-gradient(circle at 85% 80%,rgba(255,71,71,0.07) 0%,rgba(31,31,31,0) 48%);">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" dir="rtl" style="max-width:580px;overflow:hidden;border:1px solid #2b2b2b;border-radius:20px;background-color:#121212;box-shadow:0 20px 40px rgba(0,0,0,0.45),0 0 50px rgba(255,71,71,0.06);">
            <tr>
              <td style="height:4px;line-height:4px;font-size:4px;background-color:#ff4747;background-image:linear-gradient(90deg,#ff4747 0%,#e02828 100%);">&nbsp;</td>
            </tr>
            <tr>
              <td class="fury-header-pad" style="padding:22px 30px;background-color:#151515;border-bottom:1px solid #262626;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" dir="rtl">
                  <tr>
                    <td align="right" style="vertical-align:middle;">
                      <span dir="ltr" style="display:inline-block;direction:ltr;unicode-bidi:embed;font-family:'Cairo Play','Cairo',Tahoma,Arial,sans-serif;font-size:28px;font-weight:800;letter-spacing:-1px;line-height:1;color:#ffffff;"><span style="color:#ff4747;text-shadow:0 0 20px rgba(255,71,71,0.5);">F</span><span>URY</span></span>
                    </td>
                    <td align="left" style="vertical-align:middle;">
                      <span style="display:inline-block;padding:5px 12px;border-radius:999px;background-color:#261818;border:1px solid #592525;color:#ff7b7b;font-family:'Cairo',Tahoma,Arial,sans-serif;font-size:12px;font-weight:700;line-height:1.4;">فيوري • مانجا وروايات</span>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td class="fury-body-pad" align="right" style="padding:36px 32px;background-color:#121212;text-align:right;direction:rtl;">
                ${input.bodyHtml}
              </td>
            </tr>
            <tr>
              <td class="fury-footer-pad" align="right" style="padding:26px 32px;background-color:#0c0c0c;border-top:1px solid #242424;text-align:right;direction:rtl;">
                <p style="margin:0 0 8px;">
                  <span dir="ltr" style="display:inline-block;direction:ltr;unicode-bidi:embed;font-family:'Cairo Play','Cairo',Tahoma,Arial,sans-serif;font-size:19px;font-weight:800;letter-spacing:-0.8px;line-height:1;color:#ffffff;"><span style="color:#ff4747;text-shadow:0 0 16px rgba(255,71,71,0.45);">F</span><span>URY</span></span>
                </p>
                <p style="margin:0 0 14px;color:#b9b9b9;font-family:'Cairo',Tahoma,Arial,sans-serif;font-size:13px;line-height:1.8;">
                  منصتك العربية لقراءة الأعمال المصوّرة والروايات والقصص النصية ضمن تجربة داكنة ومريحة.
                </p>
                <p style="margin:0 0 16px;">
                  <span style="display:inline-block;margin:0 0 6px 6px;padding:2px 9px;border-radius:4px;background-color:#181818;border:1px solid #2b2b2b;color:#b9b9b9;font-family:'Cairo',Tahoma,Arial,sans-serif;font-size:11px;font-weight:600;">#مانجا</span>
                  <span style="display:inline-block;margin:0 0 6px 6px;padding:2px 9px;border-radius:4px;background-color:#181818;border:1px solid #2b2b2b;color:#b9b9b9;font-family:'Cairo',Tahoma,Arial,sans-serif;font-size:11px;font-weight:600;">#مانهوا</span>
                  <span style="display:inline-block;margin:0 0 6px 6px;padding:2px 9px;border-radius:4px;background-color:#181818;border:1px solid #2b2b2b;color:#b9b9b9;font-family:'Cairo',Tahoma,Arial,sans-serif;font-size:11px;font-weight:600;">#روايات</span>
                  <span style="display:inline-block;margin:0 0 6px 0;padding:2px 9px;border-radius:4px;background-color:#181818;border:1px solid #2b2b2b;color:#b9b9b9;font-family:'Cairo',Tahoma,Arial,sans-serif;font-size:11px;font-weight:600;">#قصص_نصية</span>
                </p>
                <div style="border-top:1px solid #1f1f1f;padding-top:14px;">
                  <p style="margin:0 0 6px;color:#8e8e8e;font-family:'Cairo',Tahoma,Arial,sans-serif;font-size:12px;line-height:1.7;">
                    هذه رسالة آلية مُرسلة من منصة <bdi dir="ltr" style="font-family:'Poppins','Cairo',sans-serif;color:#b9b9b9;">Fury</bdi>، ولا تحتاج للرد عليها.
                  </p>
                  <p style="margin:0;color:#737373;font-family:'Cairo',Tahoma,Arial,sans-serif;font-size:12px;line-height:1.6;">
                    © 2026 <bdi dir="ltr" style="font-family:'Poppins','Cairo',sans-serif;">Fury</bdi>. جميع الحقوق محفوظة.
                  </p>
                </div>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
