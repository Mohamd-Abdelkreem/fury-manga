import type { AdminAdPlacement } from "../types/admin.types";

export const INITIAL_ADMIN_AD_PLACEMENTS: AdminAdPlacement[] = [
  {
    id: "home-banner",
    name: "بانر الصفحة الرئيسية",
    type: "home-banner",
    enabled: true,
    provider: "Adsterra",
    configurationStatus: "pending",
    dimensions: "728 × 90",
    routes: ["/"],
    location:
      "بجوار أحدث الإصدارات على الشاشات الواسعة، وبين الأقسام على الشاشات الأصغر.",
    updatedAt: "2026-09-15",
  },
  {
    id: "catalog-banner",
    name: "بانر صفحات التصفح",
    type: "catalog-banner",
    enabled: true,
    provider: "Adsterra",
    configurationStatus: "pending",
    dimensions: "728 × 90",
    routes: ["/discover", "/stories"],
    location: "بعد أدوات البحث والتصفية وقبل شبكة النتائج.",
    updatedAt: "2026-09-10",
  },
];

export const INITIAL_ADMIN_GLOBAL_ADS = true;
