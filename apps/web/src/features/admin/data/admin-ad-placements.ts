import type { AdminAdPlacement } from "../types/admin.types";

export const ADMIN_AD_PLACEMENTS: readonly AdminAdPlacement[] = [
  {
    type: "home-banner",
    routes: ["/"],
    location: "في الصفحة الرئيسية، بعد قسم المجتمع وقبل أحدث الإصدارات.",
  },
  {
    type: "catalog-banner",
    routes: ["/discover", "/stories"],
    location:
      "بعد أدوات البحث والتصفية وقبل شبكة النتائج. المفتاح للمعاينة المحلية فقط.",
  },
];
