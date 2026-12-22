import { getEnvVarAsBoolean, getEnvVariable } from "./env.js";

export const getAdvertisingConfig = () => ({
  homePreviewEnabled:
    getEnvVariable("NODE_ENV", "development") === "development" &&
    getEnvVarAsBoolean("HOME_AD_PREVIEW_ENABLED", false),
});
