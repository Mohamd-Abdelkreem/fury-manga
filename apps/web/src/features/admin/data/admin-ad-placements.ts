import type { AdminAdPlacement } from "../types/admin.types";

export const ADMIN_AD_PLACEMENTS: readonly AdminAdPlacement[] = [
  {
    type: "home-banner",
    key: "home-banner",
    field: "homeBannerEnabled",
    title: "بانر الصفحة الرئيسية",
    routes: ["/"],
    location: "في الصفحة الرئيسية، بعد قسم المجتمع وقبل أحدث الإصدارات.",
  },
  {
    type: "catalog-banner",
    key: "manga-banner",
    field: "mangaBannerEnabled",
    title: "بانر قائمة المانجا",
    routes: ["/discover"],
    location: "بعد أدوات البحث والتصفية وقبل شبكة النتائج.",
  },
  {
    type: "catalog-banner",
    key: "stories-banner",
    field: "storiesBannerEnabled",
    title: "بانر الروايات والقصص",
    routes: ["/stories"],
    location: "بعد أدوات البحث والتصفية وقبل شبكة النتائج.",
  },
];
