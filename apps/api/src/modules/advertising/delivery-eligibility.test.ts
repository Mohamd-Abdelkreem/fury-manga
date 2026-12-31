import { describe, expect, it } from "vitest";
import { previewDecisions } from "./delivery-eligibility.js";

const settings = {
  globalEnabled: true,
  bannerEnabled: true,
  homeBannerEnabled: true,
  mangaBannerEnabled: true,
  storiesBannerEnabled: false,
  pushEnabled: true,
  interstitialEnabled: true,
  popunderEnabled: true,
  pushMinutes: 8,
  interstitialMinutes: 19,
  popunderMinutes: 31,
};
describe("Local preview policy", () => {
  it("projects only approved surfaces and effective intervals", () => {
    const work = { banner: false, push: 8, interstitial: 19, popunder: 31 };
    expect(previewDecisions(settings)).toEqual({
      home: { banner: true, push: 8, interstitial: null, popunder: null },
      manga: { ...work, banner: true },
      stories: work,
      work,
    });
  });
  it("respects global and format overrides", () => {
    expect(previewDecisions({ ...settings, globalEnabled: false })).toBeNull();
    const disabled = previewDecisions({
      ...settings,
      bannerEnabled: false,
      pushEnabled: false,
      interstitialEnabled: false,
      popunderEnabled: false,
    });
    for (const surface of Object.values(disabled ?? {}))
      expect(surface).toEqual({
        banner: false,
        push: null,
        interstitial: null,
        popunder: null,
      });
  });
});
