import { appConfig } from "../../core/config/app.config.js";

const CREDENTIAL_QUERY_KEYS = new Set([
  "token",
  "access_token",
  "refresh_token",
  "id_token",
  "code",
  "secret",
  "password",
]);

const safelyDecode = (value: string): string => {
  try {
    return decodeURIComponent(value.replace(/\+/gu, " "));
  } catch {
    return value;
  }
};

export const publicContentRouteIdentity = (
  value: string,
): string | undefined => {
  const path = value.split(/[?#]/u, 1)[0] ?? "";
  const prefix = `${appConfig.apiPrefix}/content`;
  const normalizedPath = path.toLowerCase();
  const normalizedPrefix = prefix.toLowerCase();
  if (
    normalizedPath !== normalizedPrefix &&
    !normalizedPath.startsWith(`${normalizedPrefix}/`)
  )
    return undefined;
  const relative = path.slice(prefix.length);
  if (/^\/admin(?:\/|$)/iu.test(relative)) return undefined;
  const staticRoute =
    /^\/catalog\/(works|categories|home|trending|sitemap-works)\/?$/iu.exec(
      relative,
    );
  if (staticRoute !== null)
    return `${prefix}/catalog/${staticRoute[1]?.toLowerCase() ?? ""}`;
  if (/^\/catalog\/works\/[^/]+\/?$/iu.test(relative))
    return `${prefix}/catalog/works/:workSlug`;
  if (/^\/works\/?$/iu.test(relative)) return `${prefix}/works`;
  if (/^\/works\/[^/]+\/?$/iu.test(relative))
    return `${prefix}/works/:workSlug`;
  const workChild = /^\/works\/[^/]+\/(cover|background|chapters)\/?$/iu.exec(
    relative,
  );
  if (workChild !== null)
    return `${prefix}/works/:workSlug/${workChild[1]?.toLowerCase() ?? ""}`;
  if (/^\/works\/[^/]+\/chapters\/[^/]+\/?$/iu.test(relative))
    return `${prefix}/works/:workSlug/chapters/:chapterNumber`;
  return `${prefix}/[unknown]`;
};

export const libraryRouteIdentity = (value: string): string | undefined => {
  const path = value.split(/[?#]/u, 1)[0] ?? "";
  const prefix = `${appConfig.apiPrefix}/library`;
  const normalizedPath = path.toLowerCase();
  const normalizedPrefix = prefix.toLowerCase();
  if (
    normalizedPath !== normalizedPrefix &&
    !normalizedPath.startsWith(`${normalizedPrefix}/`)
  )
    return undefined;
  const relative = path.slice(prefix.length);
  if (/^\/bookmarks\/?$/iu.test(relative)) return `${prefix}/bookmarks`;
  if (/^\/bookmarks\/[^/]+\/?$/iu.test(relative))
    return `${prefix}/bookmarks/:workId`;
  if (/^\/ratings\/[^/]+\/?$/iu.test(relative))
    return `${prefix}/ratings/:workId`;
  if (/^\/summary\/?$/iu.test(relative)) return `${prefix}/summary`;
  if (/^\/works\/by-slug\/[^/]+\/state\/?$/iu.test(relative))
    return `${prefix}/works/by-slug/:workSlug/state`;
  if (/^\/works\/[^/]+\/state\/?$/iu.test(relative))
    return `${prefix}/works/:workId/state`;
  if (/^\/works\/[^/]+\/rating-summary\/?$/iu.test(relative))
    return `${prefix}/works/:workSlug/rating-summary`;
  return `${prefix}/[unknown]`;
};

export const accountBackendRouteIdentity = (
  value: string,
): string | undefined => {
  const path = (value.split(/[?#]/u, 1)[0] ?? "")
    .toLowerCase()
    .replace(/\/$/u, "");
  if (!path.startsWith(appConfig.apiPrefix.toLowerCase() + "/"))
    return undefined;
  const relative = path.slice(appConfig.apiPrefix.length);
  if (
    /^\/users\/me\/(?:appearance(?:\/inventory)?|avatar(?:\/rendition)?|notifications(?:\/(?:unread-count|read-all))?)$/u.test(
      relative,
    )
  )
    return appConfig.apiPrefix + relative;
  if (/^\/users\/me\/appearance\/[^/]+$/u.test(relative))
    return appConfig.apiPrefix + "/users/me/appearance/:kind";
  if (/^\/users\/me\/appearance\/inventory\/[^/]+\/rendition$/u.test(relative))
    return (
      appConfig.apiPrefix + "/users/me/appearance/inventory/:designId/rendition"
    );
  const notificationAction =
    /^\/users\/me\/notifications\/[^/]+\/(read|gift-thumbnail)$/u.exec(
      relative,
    )?.[1];
  if (notificationAction)
    return (
      appConfig.apiPrefix + "/users/me/notifications/:id/" + notificationAction
    );
  if (
    /^\/community\/works\/[^/]+\/comments\/[^/]+\/appearance\/[^/]+$/u.test(
      relative,
    )
  )
    return (
      appConfig.apiPrefix +
      "/community/works/:workSlug/comments/:commentId/appearance/:kindSlot"
    );
  if (
    /^\/community\/me\/works\/[^/]+\/chapters\/[^/]+\/comments\/[^/]+\/appearance\/[^/]+$/u.test(
      relative,
    )
  )
    return (
      appConfig.apiPrefix +
      "/community/me/works/:workSlug/chapters/:chapterId/comments/:commentId/appearance/:kindSlot"
    );
  return undefined;
};

/**
 * The route identity of the protected reader family. Every reader path is
 * identified, so a reader request never reaches a log with its raw Work slug or
 * Chapter number.
 */
export const readerRouteIdentity = (value: string): string | undefined => {
  const path = value.split(/[?#]/u, 1)[0] ?? "";
  const prefix = `${appConfig.apiPrefix}/reader`;
  const normalizedPath = path.toLowerCase();
  const normalizedPrefix = prefix.toLowerCase();
  if (
    normalizedPath !== normalizedPrefix &&
    !normalizedPath.startsWith(`${normalizedPrefix}/`)
  )
    return undefined;
  const relative = path.slice(prefix.length);
  if (/^\/works\/[^/]+\/chapters\/[^/]+\/?$/iu.test(relative))
    return `${prefix}/works/:workSlug/chapters/:chapterNumber`;
  return `${prefix}/[unknown]`;
};

const COMMUNITY_PREFIX = `${appConfig.apiPrefix}/community`;

const COMMUNITY_ROUTE_PATTERNS: ReadonlyArray<readonly [RegExp, string]> = [
  [/^\/works\/[^/]+\/comments$/u, "/works/:workSlug/comments"],
  [
    /^\/works\/[^/]+\/chapters\/[^/]+\/comments$/u,
    "/works/:workSlug/chapters/:chapterId/comments",
  ],
  [/^\/me\/works\/[^/]+\/comments$/u, "/me/works/:workSlug/comments"],
  [
    /^\/me\/works\/[^/]+\/chapters\/[^/]+\/comments$/u,
    "/me/works/:workSlug/chapters/:chapterId/comments",
  ],
  [/^\/comments\/[^/]+$/u, "/comments/:commentId"],
  [/^\/me\/commands\/[^/]+$/u, "/me/commands/:commandId"],
  [/^\/me\/commands\/[^/]+\/closure$/u, "/me/commands/:commandId/closure"],
  [/^\/admin\/comments\/search$/u, "/admin/comments/search"],
  [/^\/admin\/reports\/search$/u, "/admin/reports/search"],
  [/^\/admin\/choices\/search$/u, "/admin/choices/search"],
  [/^\/admin\/comments\/[^/]+$/u, "/admin/comments/:commentId"],
  [/^\/admin\/reports\/[^/]+$/u, "/admin/reports/:reportId"],
];

export const communityRouteIdentity = (value: string): string | undefined => {
  const path = (value.split(/[?#]/u, 1)[0] ?? "").toLowerCase();
  const prefix = COMMUNITY_PREFIX.toLowerCase();
  if (path !== prefix && !path.startsWith(prefix + "/")) return undefined;
  const relative = path.slice(prefix.length).replace(/\/$/u, "");
  const match = COMMUNITY_ROUTE_PATTERNS.find(([pattern]) =>
    pattern.test(relative),
  );
  if (match !== undefined) return COMMUNITY_PREFIX + match[1];

  const commentAction = /^\/comments\/[^/]+\/(deletion|like|reports)$/u.exec(
    relative,
  )?.[1];
  if (commentAction !== undefined)
    return COMMUNITY_PREFIX + "/comments/:commentId/" + commentAction;
  const adminCommentAction =
    /^\/admin\/comments\/[^/]+\/(history|visibility|resolutions)$/u.exec(
      relative,
    )?.[1];
  if (adminCommentAction !== undefined)
    return (
      COMMUNITY_PREFIX + "/admin/comments/:commentId/" + adminCommentAction
    );
  const adminReportAction =
    /^\/admin\/reports\/[^/]+\/(review|dismissal)$/u.exec(relative)?.[1];
  if (adminReportAction !== undefined)
    return COMMUNITY_PREFIX + "/admin/reports/:reportId/" + adminReportAction;
  return COMMUNITY_PREFIX + "/[unknown]";
};

export const isPublicCommunityRequest = (
  method: string,
  route: string,
): boolean =>
  method === "GET" &&
  (route === COMMUNITY_PREFIX + "/works/:workSlug/comments" ||
    route ===
      COMMUNITY_PREFIX + "/works/:workSlug/chapters/:chapterId/comments");

const GIFT_PREFIX = `${appConfig.apiPrefix}/admin/gifts`;

export const giftRouteIdentity = (value: string): string | undefined => {
  const path = (value.split(/[?#]/u, 1)[0] ?? "").toLowerCase();
  const prefix = GIFT_PREFIX.toLowerCase();
  if (path !== prefix && !path.startsWith(prefix + "/")) return undefined;

  const relative = path.slice(prefix.length).replace(/\/$/u, "");
  if (
    /^\/(?:designs|grants|grants\/bulk\/(?:preview|confirm))$/u.test(relative)
  )
    return GIFT_PREFIX + relative;
  const design = /^\/designs\/[^/]+(\/(?:lifecycle|rendition))?$/u.exec(
    relative,
  );
  if (design) return GIFT_PREFIX + "/designs/:giftId" + (design[1] ?? "");
  if (/^\/grants\/[^/]+\/revocation$/u.test(relative))
    return GIFT_PREFIX + "/grants/:grantId/revocation";
  const bulk = /^\/grants\/bulk\/[^/]+(\/(?:resume|closure))?$/u.exec(relative);
  if (bulk) return GIFT_PREFIX + "/grants/bulk/:operationId" + (bulk[1] ?? "");
  return GIFT_PREFIX + "/[unknown]";
};

export const adminSupportRouteIdentity = (
  value: string,
): string | undefined => {
  const path = (value.split(/[?#]/u, 1)[0] ?? "")
    .toLowerCase()
    .replace(/\/$/u, "");
  const prefix = appConfig.apiPrefix.toLowerCase();
  if (!path.startsWith(prefix + "/")) return undefined;
  const relative = path.slice(prefix.length);
  if (
    [
      "/admin/users",
      "/admin/support",
      "/admin/overview",
      "/admin/ads",
      "/support/contact",
      "/support/issues",
    ].includes(relative)
  )
    return appConfig.apiPrefix + relative;
  const user = /^\/admin\/users\/[^/]+(\/(?:notes|status))?$/u.exec(relative);
  if (user !== null)
    return appConfig.apiPrefix + "/admin/users/:userId" + (user[1] ?? "");
  const support = /^\/admin\/support\/[^/]+(\/(?:note|status))?$/u.exec(
    relative,
  );
  if (support !== null)
    return (
      appConfig.apiPrefix + "/admin/support/:submissionId" + (support[1] ?? "")
    );
  if (/^\/(?:admin\/(?:users|support|overview)|support)\//u.test(relative))
    return appConfig.apiPrefix + "/[unknown]";
  return undefined;
};

const publicAdvertisingRouteIdentity = (value: string): string | undefined => {
  const path = (value.split(/[?#]/u, 1)[0] ?? "")
    .replace(/\/$/u, "")
    .toLowerCase();
  return ["home", "preview"]
    .map((name) => `${appConfig.apiPrefix}/advertising/${name}`)
    .find((route) => route.toLowerCase() === path);
};

/**
 * The route identity of every family whose response or log must not retain the raw
 * request path, query, parameters or headers.
 */
export const apiRouteIdentity = (value: string): string | undefined =>
  publicContentRouteIdentity(value) ??
  libraryRouteIdentity(value) ??
  readerRouteIdentity(value) ??
  accountBackendRouteIdentity(value) ??
  communityRouteIdentity(value) ??
  giftRouteIdentity(value) ??
  adminSupportRouteIdentity(value) ??
  publicAdvertisingRouteIdentity(value);

/**
 * Every protected reader response depends on the caller's credentials and its
 * Chapter content, so it must never reach a shared cache.
 */
export const isReaderRoute = (value: string): boolean =>
  readerRouteIdentity(value) !== undefined;

const PUBLIC_LIBRARY_RATING_SUMMARY = `${appConfig.apiPrefix}/library/works/:workSlug/rating-summary`;

/**
 * Every library response depends on the caller's credentials except the
 * credential-free public rating aggregate, so only the private family varies on the
 * authorization and cookie headers.
 */
export const isPrivateLibraryRoute = (value: string): boolean => {
  const identity = libraryRouteIdentity(value);
  return identity !== undefined && identity !== PUBLIC_LIBRARY_RATING_SUMMARY;
};

export const sanitizeRequestUrl = (value: string): string => {
  const publicRoute = apiRouteIdentity(value);
  if (publicRoute !== undefined) return publicRoute;
  const queryStart = value.indexOf("?");
  if (queryStart === -1) return value;
  const fragmentStart = value.indexOf("#", queryStart);
  const path = value.slice(0, queryStart);
  const query =
    fragmentStart === -1
      ? value.slice(queryStart + 1)
      : value.slice(queryStart + 1, fragmentStart);
  const fragment = fragmentStart === -1 ? "" : value.slice(fragmentStart);
  const sanitized = query
    .split("&")
    .map((part) => {
      const equals = part.indexOf("=");
      const rawKey = equals === -1 ? part : part.slice(0, equals);
      return CREDENTIAL_QUERY_KEYS.has(safelyDecode(rawKey).toLowerCase())
        ? `${rawKey}=[REDACTED]`
        : part;
    })
    .join("&");
  return `${path}?${sanitized}${fragment}`;
};

export const sanitizeRequestQuery = (
  value: unknown,
): Record<string, unknown> | undefined => {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return undefined;
  }
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [
      key,
      CREDENTIAL_QUERY_KEYS.has(key.toLowerCase()) ? "[REDACTED]" : item,
    ]),
  );
};

export const sanitizeRequestForLog = (
  value: Record<string, unknown>,
): Record<string, unknown> => {
  const url = value["originalUrl"] ?? value["url"];
  const publicRoute =
    typeof url === "string" ? apiRouteIdentity(url) : undefined;
  const communityRoute =
    typeof url === "string" ? communityRouteIdentity(url) : undefined;
  const accountRoute =
    typeof url === "string" ? accountBackendRouteIdentity(url) : undefined;
  const giftRoute =
    typeof url === "string" ? giftRouteIdentity(url) : undefined;
  const adminSupportRoute =
    typeof url === "string" ? adminSupportRouteIdentity(url) : undefined;
  // Same-origin Referer and proxy URL headers can retain the public search or raw path.
  return {
    ...value,
    ...(publicRoute === undefined
      ? {}
      : {
          query: undefined,
          params: undefined,
          headers: undefined,
          path: publicRoute,
          ...(accountRoute === undefined &&
          communityRoute === undefined &&
          giftRoute === undefined &&
          adminSupportRoute === undefined
            ? {}
            : { body: undefined }),
        }),
    ...(typeof value["url"] === "string"
      ? {
          url:
            accountRoute ?? communityRoute ?? sanitizeRequestUrl(value["url"]),
        }
      : {}),
    ...(typeof value["originalUrl"] === "string"
      ? { originalUrl: sanitizeRequestUrl(value["originalUrl"]) }
      : {}),
    ...(publicRoute !== undefined ||
    sanitizeRequestQuery(value["query"]) === undefined
      ? {}
      : { query: sanitizeRequestQuery(value["query"]) }),
    raw: undefined,
  };
};
