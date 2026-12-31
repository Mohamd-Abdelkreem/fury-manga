import type {
  AdvertisingSettings,
  HomeAdvertising,
  UpdateAdvertisingSettingsInput,
} from "@fury/contracts";
import type { DatabaseClient, Prisma } from "@fury/database";

import type { getAdvertisingConfig } from "../../core/config/advertising.config.js";
import {
  lockActiveAdministrator,
  readActiveAdministrator,
} from "../users/admin-authority.js";
import { AdvertisingVersionException } from "./advertising.errors.js";

import { previewDecisions, settingsChange } from "./delivery-eligibility.js";

export class AdvertisingService {
  constructor(
    private readonly database: DatabaseClient,
    private readonly config: ReturnType<typeof getAdvertisingConfig>,
    private readonly currentTime: () => Date,
  ) {}

  async readSettings(actorId: string): Promise<AdvertisingSettings> {
    return this.database.$transaction(
      async (transaction) => {
        await readActiveAdministrator(transaction, actorId);
        const settings =
          await transaction.advertisingSettings.findUniqueOrThrow({
            where: { id: 1 },
            select: this.settingsSelect,
          });
        return this.projectSettings(settings);
      },
      { isolationLevel: "RepeatableRead" },
    );
  }

  async updateSettings(
    actorId: string,
    input: UpdateAdvertisingSettingsInput,
  ): Promise<AdvertisingSettings> {
    return this.database.$transaction(async (transaction) => {
      await lockActiveAdministrator(transaction, actorId);
      const [saved] = await transaction.advertisingSettings.updateManyAndReturn(
        {
          where: { id: 1, version: input.expectedVersion },
          data: {
            ...settingsChange(input),
            updatedBy: actorId,
            version: { increment: 1 },
            updatedAt: this.currentTime(),
          },
          select: this.settingsSelect,
        },
      );
      if (saved === undefined) throw new AdvertisingVersionException();
      return this.projectSettings(saved);
    });
  }

  async readPreview() {
    if (this.config.provider === "disabled") return null;
    const settings = await this.database.advertisingSettings.findUnique({
      where: { id: 1 },
      select: this.settingsSelect,
    });
    return settings ? previewDecisions(settings) : null;
  }
  async readHomeDelivery(): Promise<HomeAdvertising> {
    return {
      mode: (await this.readPreview())?.home.banner
        ? "local-preview"
        : "disabled",
    };
  }

  // Helper methods

  private readonly settingsSelect = {
    bannerEnabled: true,
    mangaBannerEnabled: true,
    storiesBannerEnabled: true,
    pushEnabled: true,
    interstitialEnabled: true,
    popunderEnabled: true,
    pushMinutes: true,
    interstitialMinutes: true,
    popunderMinutes: true,
    globalEnabled: true,
    homeBannerEnabled: true,
    version: true,
    updatedAt: true,
  } satisfies Prisma.AdvertisingSettingsSelect;

  private projectSettings(
    settings: Prisma.AdvertisingSettingsGetPayload<{
      select: AdvertisingService["settingsSelect"];
    }>,
  ): AdvertisingSettings {
    return {
      ...settings,
      previewAvailable: this.config.provider === "local-preview",
      updatedAt: settings.updatedAt.toISOString(),
      providerStatus: "unavailable",
    };
  }
}
