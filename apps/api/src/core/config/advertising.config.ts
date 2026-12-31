import { getEnvVarAsBoolean, getEnvVariable } from "./env.js";

// Production providers require a separate capability review and deployment decision.
export const getAdvertisingConfig = () => {
  const preview =
    getEnvVariable("NODE_ENV", "disabled") === "development" &&
    getEnvVarAsBoolean("HOME_AD_PREVIEW_ENABLED", false);
  return { provider: preview ? "local-preview" : "disabled" } as const;
};
