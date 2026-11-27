import type {
  AdminActivityEvent,
  AdminAdPlacement,
  AdminContactMessage,
  AdminDashboardMetrics,
  AdminGiftDesign,
  AdminGiftGrantRecord,
  AdminUser,
  AdminUserDetail,
  AdminUserSummary,
} from "../types/admin.types";

export const INITIAL_ADMIN_USER: AdminUserSummary = {
  name: "أحمد المنصور",
  email: "admin@fury.local",
  role: "مدير النظام والمحتوى",
};

export const INITIAL_ADMIN_METRICS: AdminDashboardMetrics = {
  publishedChapters: 174,
  activeUsers: 1850,
  openReports: 3,
  unreadMessages: 5,
};

export const INITIAL_ADMIN_ACTIVITY: AdminActivityEvent[] = [
  {
    id: "act-1",
    type: "chapter_published",
    title: "نشر فصل جديد",
    description: "تم نشر الفصل 43 من عمل 'سمة المكتنز'.",
    timestamp: "منذ ساعتين",
    actor: "فريق التحرير",
  },
  {
    id: "act-2",
    type: "report_opened",
    title: "بلاغ جديد عن تعليق مخالف",
    description: "بلاغ بانتظار المراجعة في قسم تعليقات الفصل 42.",
    timestamp: "منذ 4 ساعات",
    actor: "نظام الإشراف",
  },
  {
    id: "act-5",
    type: "user_registered",
    title: "انضمام مترجم جديد",
    description: "تم التحقق من حساب العضو 'فارس الكلمات' كمترجم معتمد.",
    timestamp: "منذ 3 أيام",
    actor: "إدارة الحسابات",
  },
];

const USER_1: AdminUser = {
  id: "user-1",
  name: "طارق النجار",
  email: "tarek.najjar@example.com",
  role: "user",
  status: "suspended",
  avatarUrl: "/anime/473048.jpg",
  joinedAt: "2025-08-12",
  lastActiveAt: "2026-09-10",
  giftsCount: 0,
};

const USER_2: AdminUser = {
  id: "user-2",
  name: "سارة العتيبي",
  email: "sara.otaibi@example.com",
  role: "user",
  status: "active",
  avatarUrl: "/anime/366722.jpg",
  joinedAt: "2025-05-14",
  lastActiveAt: "2026-09-18",
  giftsCount: 2,
};

const USER_3: AdminUser = {
  id: "user-3",
  name: "كريم ممدوح",
  email: "karim.mamdouh@example.com",
  role: "user",
  status: "active",
  avatarUrl: "/anime/463592.jpg",
  joinedAt: "2026-02-01",
  lastActiveAt: "2026-09-16",
  giftsCount: 0,
};

const USER_4: AdminUser = {
  id: "user-4",
  name: "ليلى الهاشمي",
  email: "layla.hashimi@example.com",
  role: "user",
  status: "active",
  avatarUrl: "/anime/411246.jpg",
  joinedAt: "2024-11-20",
  lastActiveAt: "2026-09-18",
  giftsCount: 1,
};

const USER_5: AdminUser = {
  id: "user-5",
  name: "أحمد المنصور",
  email: "admin@fury.local",
  role: "admin",
  status: "active",
  avatarUrl: "/anime/384226.jpg",
  joinedAt: "2024-01-01",
  lastActiveAt: "2026-09-18",
  giftsCount: 1,
};

export const INITIAL_ADMIN_USERS: AdminUser[] = [
  USER_1,
  USER_2,
  USER_3,
  USER_4,
  USER_5,
];

export const INITIAL_ADMIN_USER_DETAILS: Record<string, AdminUserDetail> = {
  "user-1": {
    ...USER_1,
    readingProgress: [
      {
        workId: "trait-hoarder",
        workTitle: "سمة المكتنز",
        lastChapterNumber: 15,
        lastChapterTitle: "خطة التسلل",
        lastReadAt: "2026-09-10",
      },
    ],
    bookmarks: [
      {
        workId: "trait-hoarder",
        workTitle: "سمة المكتنز",
        coverImage: "/anime/341452.jpg",
        totalChapters: 43,
        addedAt: "2025-09-01",
      },
    ],
    ownedGifts: [],
    moderationNotes: [
      {
        id: "note-1",
        author: "أحمد المنصور",
        content:
          "تم تعليق الحساب لمخالفة معايير المجتمع في قسم التعليقات وتكرار السب.",
        createdAt: "2026-09-10",
      },
    ],
  },
  "user-2": {
    ...USER_2,
    readingProgress: [
      {
        workId: "city-of-amber",
        workTitle: "مدينة الكهرمان",
        lastChapterNumber: 3,
        lastChapterTitle: "همسات تحت القبة الزجاجية",
        lastReadAt: "2026-09-17",
      },
    ],
    bookmarks: [
      {
        workId: "city-of-amber",
        workTitle: "مدينة الكهرمان",
        coverImage: "/anime/366722.jpg",
        totalChapters: 3,
        addedAt: "2026-02-10",
      },
    ],
    ownedGifts: [
      {
        grantId: "grant-1",
        giftId: "ember-ring",
        giftName: "حلقة اللهب",
        giftType: "avatar_frame",
        grantedAt: "2026-08-01",
        grantedBy: "أحمد المنصور",
        reason: "تكريم القراء الأكثر تفاعلاً",
      },
      {
        grantId: "grant-2",
        giftId: "golden-chapter",
        giftName: "الفصل الذهبي",
        giftType: "comment_decoration",
        grantedAt: "2026-09-01",
        grantedBy: "أحمد المنصور",
        reason: "مساهمة مميزة في النقاشات النقدية",
      },
    ],
    moderationNotes: [],
  },
  "user-3": {
    ...USER_3,
    readingProgress: [
      {
        workId: "solo-leveling-remake",
        workTitle: "سيد الظلال الصاعد",
        lastChapterNumber: 50,
        lastChapterTitle: "صدام الظلال",
        lastReadAt: "2026-09-16",
      },
    ],
    bookmarks: [],
    ownedGifts: [],
    moderationNotes: [],
  },
  "user-4": {
    ...USER_4,
    readingProgress: [
      {
        workId: "echo-of-silence",
        workTitle: "صدى الصمت",
        lastChapterNumber: 8,
        lastChapterTitle: "رسالة داخل زجاجة مكسورة",
        lastReadAt: "2026-09-18",
      },
    ],
    bookmarks: [
      {
        workId: "echo-of-silence",
        workTitle: "صدى الصمت",
        coverImage: "/anime/463592.jpg",
        totalChapters: 8,
        addedAt: "2026-03-05",
      },
    ],
    ownedGifts: [
      {
        grantId: "grant-3",
        giftId: "ember-note",
        giftName: "هامش الجمر",
        giftType: "comment_decoration",
        grantedAt: "2026-07-15",
        grantedBy: "أحمد المنصور",
        reason: "تكريم فريق الإشراف التطوعي",
      },
    ],
    moderationNotes: [],
  },
  "user-5": {
    ...USER_5,
    readingProgress: [],
    bookmarks: [],
    ownedGifts: [
      {
        grantId: "grant-4",
        giftId: "founder-mark",
        giftName: "شارة المؤسس",
        giftType: "avatar_frame",
        grantedAt: "2024-01-01",
        grantedBy: "النظام",
        reason: "حساب إدارة النظام",
      },
    ],
    moderationNotes: [],
  },
};

export const INITIAL_ADMIN_GIFTS: AdminGiftDesign[] = [
  {
    id: "ember-ring",
    name: "حلقة اللهب",
    description: "إطار مرجاني هادئ يترك الصورة واضحة.",
    type: "avatar_frame",
    status: "active",
    accentColor: "#ff6868",
    ringColor: "rgba(255, 71, 71, 0.24)",
    createdAt: "2025-05-01",
    recipientCount: 38,
  },
  {
    id: "night-reader",
    name: "قارئ الليل",
    description: "إطار داكن بلمسة فضية خافتة.",
    type: "avatar_frame",
    status: "active",
    accentColor: "#d8d8d8",
    ringColor: "rgba(255, 255, 255, 0.14)",
    createdAt: "2025-07-10",
    recipientCount: 15,
  },
  {
    id: "founder-mark",
    name: "شارة المؤسس",
    description: "هدية سابقة لم تعد متاحة للاستخدام.",
    type: "avatar_frame",
    status: "archived",
    accentColor: "#ffb300",
    ringColor: "rgba(255, 179, 0, 0.18)",
    createdAt: "2024-01-01",
    recipientCount: 120,
  },
  {
    id: "ember-note",
    name: "هامش الجمر",
    description: "حافة مرجانية رفيعة مع خلفية Fury الداكنة.",
    type: "comment_decoration",
    status: "active",
    accentColor: "#ff4747",
    tone: "ember",
    createdAt: "2025-06-15",
    recipientCount: 45,
  },
  {
    id: "golden-chapter",
    name: "الفصل الذهبي",
    description: "تفصيل ذهبي محدود للتمييز من دون إضعاف القراءة.",
    type: "comment_decoration",
    status: "active",
    accentColor: "#ffb300",
    tone: "gold",
    createdAt: "2025-09-01",
    recipientCount: 22,
  },
  {
    id: "old-ink",
    name: "حبر الأرشيف",
    description: "زخرفة موقوفة لا يمكن اختيارها حاليًا.",
    type: "comment_decoration",
    status: "disabled",
    accentColor: "#8e9297",
    tone: "midnight",
    createdAt: "2025-02-14",
    recipientCount: 5,
  },
];

export const INITIAL_ADMIN_GIFT_GRANTS: AdminGiftGrantRecord[] = [
  {
    id: "grant-1",
    giftId: "ember-ring",
    giftName: "حلقة اللهب",
    giftType: "avatar_frame",
    userId: "user-2",
    userName: "سارة العتيبي",
    userEmail: "sara.otaibi@example.com",
    grantedBy: "أحمد المنصور",
    grantedAt: "2026-08-01",
    reason: "تكريم القراء الأكثر تفاعلاً",
    notificationTitle: "مبروك! حصلت على إطار صورة شخصية جديد",
    notificationBody:
      "يسر إدارة Fury منحك إطار 'حلقة اللهب' تكريماً لتفاعلك ومشاركاتك المتميزة في المجتمع.",
  },
  {
    id: "grant-2",
    giftId: "golden-chapter",
    giftName: "الفصل الذهبي",
    giftType: "comment_decoration",
    userId: "user-2",
    userName: "سارة العتيبي",
    userEmail: "sara.otaibi@example.com",
    grantedBy: "أحمد المنصور",
    grantedAt: "2026-09-01",
    reason: "مساهمة مميزة في النقاشات النقدية",
    notificationTitle: "هدية جديدة لتعليقاتك!",
    notificationBody:
      "تم تفعيل ميزة زخرفة التعليقات 'الفصل الذهبي' لحسابك. يمكنك تفعيلها من إعدادات حسابك.",
  },
  {
    id: "grant-3",
    giftId: "ember-note",
    giftName: "هامش الجمر",
    giftType: "comment_decoration",
    userId: "user-4",
    userName: "ليلى الهاشمي",
    userEmail: "layla.hashimi@example.com",
    grantedBy: "أحمد المنصور",
    grantedAt: "2026-07-15",
    reason: "تكريم فريق الإشراف التطوعي",
    notificationTitle: "تقدير لجهودك الإشرافية",
    notificationBody:
      "شكراً لجهودك الدؤوبة في الحفاظ على مجتمع Fury راقياً ونظيفاً.",
  },
];

export const INITIAL_ADMIN_REPORT_PREVIEW_COUNT = 3;

export const INITIAL_ADMIN_CONTACT_MESSAGES: AdminContactMessage[] = [
  {
    id: "msg-1",
    name: "عمر الفاروق",
    email: "omar.farouk@example.com",
    senderType: "visitor",
    subject: "طلب انضمام لفريق الترجمة والتبييض",
    category: "انضمام للفريق",
    message:
      "مرحباً إدارة Fury،\n\nأنا مترجم ذو خبرة 3 سنوات في ترجمة أعمال المانغا والمانهوا من الكورية والإنجليزية إلى العربية.\nيسعدني الانضمام إلى فريق عملكم للمساهمة في ترجمة الأعمال الجديدة بجودة عالية والتزام بالمواعيد المحددة.\n\nبانتظار ردكم الكريم وتزويدي باختبار القبول.",
    status: "unread",
    isRead: false,
    createdAt: "2026-09-18 11:20",
  },
  {
    id: "msg-2",
    name: "سارة العتيبي",
    email: "sara.otaibi@example.com",
    senderType: "registered",
    userId: "user-2",
    subject: "اقتراح إضافة وسم تصنيف جديد للروايات",
    category: "اقتراح تحسين",
    message:
      "السلام عليكم ورحمة الله وبركاته،\n\nأقترح إضافة تصنيف فرعي باسم 'أكاديمية سحرية' حيث توجد أعمال كثيرة تنتمي لهذا النمط ويسهل على القراء تصفحها والوصول إليها عبر صفحة التصنيفات الرئيسية.\n\nشكراً لجهودكم المستمرة في تطوير المنصة.",
    status: "open",
    isRead: true,
    createdAt: "2026-09-17 15:40",
    internalNote: "فكرة ممتازة، سيتم إدراجها ضمن تحديث شجرة التصنيفات القادم.",
  },
  {
    id: "msg-3",
    name: "يوسف المهدي",
    email: "youssef.mehdi@example.com",
    senderType: "visitor",
    subject: "مشكلة في تحميل صفحات الفصل 12",
    category: "مشكلة تقنية",
    message:
      "السلام عليكم،\n\nأواجه بطء شديد وعدم ظهور لبعض الصور في الفصول القديمة عند استخدام متصفح سفاري على الهاتف.\nهل الخوادم تواجه ضغطاً في فترات المساء؟",
    status: "resolved",
    isRead: true,
    createdAt: "2026-09-15 08:30",
    internalNote: "تم فحص الروابط وتحديث ملفات التخزين المؤقت CDN.",
  },
  {
    id: "msg-4",
    name: "كريم ممدوح",
    email: "karim.mamdouh@example.com",
    senderType: "registered",
    userId: "user-3",
    subject: "استفسار بخصوص حفظ تقدم القراءة",
    category: "استفسار عام",
    message:
      "مرحباً،\n\nأود معرفة طريقة حفظ تقدم القراءة عند فتح الفصل من أكثر من جهاز.\nوشكراً لكم.",
    status: "unread",
    isRead: false,
    createdAt: "2026-09-18 14:10",
  },
  {
    id: "msg-5",
    name: "شركة الإعلانات الرقمية",
    email: "partnership@adnetwork-sample.com",
    senderType: "visitor",
    subject: "عرض شراكة إعلانية تجارية",
    category: "شراكات وأعمال",
    message:
      "نود التواصل مع المسؤول التجاري لمنصة Fury لمناقشة شراء مساحات إعلانية مباشرة بنظام CPM على الصفحات الأكثر زيارة في الشرق الأوسط.",
    status: "archived",
    isRead: true,
    createdAt: "2026-08-20 12:00",
    internalNote:
      "تمت الأرشفة، المنصة تعتمد على Adsterra حصرياً في هذه المرحلة.",
  },
];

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
