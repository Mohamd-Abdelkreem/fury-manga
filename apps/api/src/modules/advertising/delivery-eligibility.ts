import type {
  AdvertisingSettings,
  UpdateAdvertisingSettingsInput,
  AdDecision,
} from "@fury/contracts";

const switches = {
  global: "globalEnabled",
  "home-banner": "homeBannerEnabled",
  "manga-banner": "mangaBannerEnabled",
  "stories-banner": "storiesBannerEnabled",
  banner: "bannerEnabled",
  push: "pushEnabled",
  interstitial: "interstitialEnabled",
  popunder: "popunderEnabled",
} as const;
export function settingsChange(input: UpdateAdvertisingSettingsInput) {
  return "minutes" in input
    ? { [input.key]: input.minutes }
    : { [switches[input.key]]: input.enabled };
}

type Policy = Omit<
  AdvertisingSettings,
  "previewAvailable" | "providerStatus" | "updatedAt" | "version"
>;
export function previewDecisions(s: Policy) {
  if (!s.globalEnabled) return null;
  const common: AdDecision = {
    banner: false,
    push: s.pushEnabled ? s.pushMinutes : null,
    interstitial: s.interstitialEnabled ? s.interstitialMinutes : null,
    popunder: s.popunderEnabled ? s.popunderMinutes : null,
  };
  return {
    home: {
      ...common,
      banner: s.bannerEnabled && s.homeBannerEnabled,
      interstitial: null,
      popunder: null,
    },
    manga: { ...common, banner: s.bannerEnabled && s.mangaBannerEnabled },
    stories: { ...common, banner: s.bannerEnabled && s.storiesBannerEnabled },
    work: common,
  };
}
