import {
  adminOperationErrorResponseSchema,
  advertisingPreviewResponseSchema,
  advertisingSettingsResponseSchema,
  homeAdvertisingResponseSchema,
} from "@fury/contracts";
import pino from "pino";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { createApp } from "./app.js";
import { createMediaConfig } from "./core/config/media.config.js";
import {
  api,
  startAdminBackend,
} from "./test-support/admin-backend.test-helper.js";
import {
  closeTestServers,
  listenOnTestLoopback,
} from "./test-support/http-server.test-helper.js";

const adminAds = `${api}/admin/ads`;
const homeAds = `${api}/advertising/home`;

describe("Home advertising settings", () => {
  let fixture: Awaited<ReturnType<typeof startAdminBackend>>;
  let admin: Awaited<ReturnType<typeof fixture.session>>;
  let secondAdmin: typeof admin;
  let reader: typeof admin;
  let now: Date;

  beforeAll(async () => {
    fixture = await startAdminBackend(() => now);
    admin = await fixture.session(
      (await fixture.createAccount({ role: "ADMIN" })).email,
    );
    secondAdmin = await fixture.session(
      (await fixture.createAccount({ role: "ADMIN" })).email,
    );
    reader = await fixture.session((await fixture.createAccount()).email);
  });

  afterAll(async () => fixture.close());

  const readSettings = async (session = admin) =>
    advertisingSettingsResponseSchema.parse(
      (
        await session
          .authorize(fixture.http.get(adminAds))
          .expect(200)
          .expect("Cache-Control", "private, no-store")
      ).body,
    ).data;

  const readDelivery = async (http = fixture.http) =>
    homeAdvertisingResponseSchema.parse(
      (await http.get(homeAds).expect(200).expect("Cache-Control", "no-store"))
        .body,
    ).data;

  it("starts disabled, persists separate enables across sessions, and atomically rejects a racing stale change", async () => {
    const initial = await readSettings();
    expect(initial).toMatchObject({
      bannerEnabled: false,
      mangaBannerEnabled: false,
      storiesBannerEnabled: false,
      pushEnabled: false,
      interstitialEnabled: false,
      popunderEnabled: false,
      pushMinutes: 10,
      interstitialMinutes: 20,
      popunderMinutes: 30,

      globalEnabled: false,
      homeBannerEnabled: false,
      version: 0,
      providerStatus: "unavailable",
    });
    expect(await readDelivery()).toEqual({ mode: "disabled" });
    expect(await readSettings(secondAdmin)).toEqual(initial);

    now = new Date("2026-11-30T12:00:00.000Z");
    const global = await admin
      .write(fixture.http.patch(adminAds))
      .send({
        key: "global",
        enabled: true,
        expectedVersion: initial.version,
      })
      .expect(200);
    const globalSaved = advertisingSettingsResponseSchema.parse(
      global.body,
    ).data;
    expect(globalSaved).toEqual({
      ...initial,
      globalEnabled: true,
      version: 1,
      updatedAt: now.toISOString(),
    });

    now = new Date("2026-11-30T12:01:00.000Z");
    const contenders = await Promise.all(
      [admin, secondAdmin].map((session) =>
        session.write(fixture.http.patch(adminAds)).send({
          key: "home-banner",
          enabled: true,
          expectedVersion: globalSaved.version,
        }),
      ),
    );
    expect(contenders.map(({ status }) => status).sort()).toEqual([200, 409]);
    const failed = contenders.find(({ status }) => status === 409);
    expect(adminOperationErrorResponseSchema.parse(failed?.body).code).toBe(
      "VERSION_CONFLICT",
    );
    const saved = await readSettings(secondAdmin);
    expect(saved).toEqual({
      ...globalSaved,
      homeBannerEnabled: true,
      version: 2,
      updatedAt: now.toISOString(),
    });
    const succeeded = contenders.find(({ status }) => status === 200);
    expect(
      advertisingSettingsResponseSchema.parse(succeeded?.body).data,
    ).toEqual(saved);
    expect(
      await fixture.database.advertisingSettings.findUnique({
        where: { id: 1 },
      }),
    ).toEqual({
      id: 1,
      updatedBy: expect.any(String) as unknown,
      bannerEnabled: false,
      mangaBannerEnabled: false,
      storiesBannerEnabled: false,
      pushEnabled: false,
      interstitialEnabled: false,
      popunderEnabled: false,
      pushMinutes: 10,
      interstitialMinutes: 20,
      popunderMinutes: 30,
      globalEnabled: true,
      homeBannerEnabled: true,
      version: 2,
      updatedAt: now,
    });
    expect(await readDelivery()).toEqual({ mode: "disabled" });
  });

  it("denies guest, reader and missing CSRF, rejects invalid settings, and leaves the stored state intact", async () => {
    const initial = await readSettings();
    const input = {
      key: "global",
      enabled: false,
      expectedVersion: initial.version,
    };
    await fixture.http.get(adminAds).expect(401);
    await fixture.http.patch(adminAds).send(input).expect(401);
    await reader.authorize(fixture.http.get(adminAds)).expect(403);
    await reader.write(fixture.http.patch(adminAds)).send(input).expect(403);
    await admin.authorize(fixture.http.patch(adminAds)).send(input).expect(403);
    for (const invalid of [
      { ...input, key: "catalog-banner" },
      { ...input, key: "script" },
      ...[0, -1, 1.2, 1441, "10"].map((minutes) => ({
        key: "pushMinutes",
        minutes,
        expectedVersion: initial.version,
      })),
      { ...input, enabled: "false" },
      { ...input, expectedVersion: -1 },
      { key: "global", enabled: true },
      { ...input, providerCode: "<script>preview</script>" },
    ]) {
      await admin.write(fixture.http.patch(adminAds)).send(invalid).expect(400);
    }
    await admin
      .authorize(fixture.http.get(`${adminAds}?preview=true`))
      .expect(400);
    await fixture.http.get(`${homeAds}?preview=true`).expect(400);
    await fixture.http.get(`${api}/advertising/catalog`).expect(404);
    expect(await readSettings()).toEqual(initial);
  });

  it("permits only the opted-in development preview and requires both saved switches", async () => {
    const appDependencies = {
      database: fixture.database,
      logger: pino({ level: "silent" }),
      mediaConfig: createMediaConfig(fixture.root),
    };
    const startWithEnv = async (
      environment: string,
      flag: string | undefined,
    ) => {
      vi.stubEnv("NODE_ENV", environment);
      vi.stubEnv("HOME_AD_PREVIEW_ENABLED", flag);
      try {
        return await listenOnTestLoopback(createApp(appDependencies));
      } finally {
        vi.unstubAllEnvs();
      }
    };
    const [preview, production, defaultDevelopment] = [
      await startWithEnv("development", "true"),
      await startWithEnv("production", "true"),
      await startWithEnv("development", undefined),
    ];
    const initial = await readSettings();
    try {
      for (const [globalEnabled, homeBannerEnabled, mode] of [
        [false, false, "disabled"],
        [true, false, "disabled"],
        [false, true, "disabled"],
        [true, true, "local-preview"],
      ] as const) {
        await fixture.database.advertisingSettings.update({
          where: { id: 1 },
          data: { globalEnabled, homeBannerEnabled, bannerEnabled: true },
        });
        expect(await readDelivery(request(preview))).toEqual({ mode });
      }
      const endpoint = api + "/advertising/preview";
      expect(
        advertisingPreviewResponseSchema.parse(
          (await request(production).get(endpoint).expect(200)).body,
        ).data,
      ).toBeNull();
      expect(
        advertisingPreviewResponseSchema.parse(
          (await request(preview).get(endpoint).expect(200)).body,
        ).data?.home,
      ).toEqual({
        banner: true,
        push: null,
        interstitial: null,
        popunder: null,
      });
      expect(await readDelivery(request(production))).toEqual({
        mode: "disabled",
      });
      expect(await readDelivery(request(defaultDevelopment))).toEqual({
        mode: "disabled",
      });
    } finally {
      await closeTestServers([preview, production, defaultDevelopment]);
      await fixture.database.advertisingSettings.update({
        where: { id: 1 },
        data: {
          bannerEnabled: initial.bannerEnabled,
          globalEnabled: initial.globalEnabled,
          homeBannerEnabled: initial.homeBannerEnabled,
          updatedAt: initial.updatedAt,
        },
      });
    }
  });

  it("persists independent formats, placements and intervals for the second administrator", async () => {
    let version = (await readSettings()).version;
    for (const key of [
      "banner",
      "manga-banner",
      "stories-banner",
      "push",
      "interstitial",
      "popunder",
      "pushMinutes",
      "interstitialMinutes",
      "popunderMinutes",
    ]) {
      await admin
        .write(fixture.http.patch(adminAds))
        .send({
          key,
          expectedVersion: version,
          ...(key.endsWith("Minutes") ? { minutes: 42 } : { enabled: true }),
        })
        .expect(200);
      version++;
    }
    expect(await readSettings(secondAdmin)).toMatchObject({
      version,
      bannerEnabled: true,
      mangaBannerEnabled: true,
      storiesBannerEnabled: true,
      pushEnabled: true,
      interstitialEnabled: true,
      popunderEnabled: true,
      pushMinutes: 42,
      interstitialMinutes: 42,
      popunderMinutes: 42,
    });
  });
});
