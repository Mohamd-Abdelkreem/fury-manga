import { getEnvVarAsInteger } from "./env.js";

const maxRequests = getEnvVarAsInteger("API_RATE_LIMIT_MAX", 150, 1, 100_000);
const userMaxRequests = getEnvVarAsInteger(
  "API_RATE_LIMIT_USER_MAX",
  Math.max(240, maxRequests),
  1,
  100_000,
);

export const rateLimitConfig = Object.freeze({
  windowMs: getEnvVarAsInteger(
    "API_RATE_LIMIT_WINDOW_MS",
    60_000,
    1_000,
    86_400_000,
  ),
  maxRequests,
  userMaxRequests,
  adminMaxRequests: getEnvVarAsInteger(
    "API_RATE_LIMIT_ADMIN_MAX",
    Math.max(400, userMaxRequests),
    1,
    100_000,
  ),
});

export const mediaUploadLimits = Object.freeze({ user: 30, admin: 60 });
export const communityWriteLimits = Object.freeze({ user: 45, admin: 90 });
