import { Router, type RequestHandler } from "express";

import { updateAdvertisingSettingsInputSchema } from "@fury/contracts";

import {
  administrator,
  adminWrite,
  bodylessRead,
} from "../../middlewares/admin-request.js";
import type { AdvertisingController } from "./advertising.controller.js";

export const advertisingRoutes = (
  controller: AdvertisingController,
  authenticate: RequestHandler,
): Router => {
  const router = Router();
  router.get("/advertising/preview", ...bodylessRead(), controller.preview);
  router.get("/advertising/home", ...bodylessRead(), controller.home);
  router.get(
    "/admin/ads",
    ...administrator(authenticate),
    ...bodylessRead(),
    controller.settings,
  );
  router.patch(
    "/admin/ads",
    ...administrator(authenticate),
    ...adminWrite({ body: updateAdvertisingSettingsInputSchema }),
    controller.update,
  );
  return router;
};
