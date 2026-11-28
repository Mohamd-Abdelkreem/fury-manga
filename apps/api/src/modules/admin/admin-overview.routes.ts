import { Router, type RequestHandler } from "express";

import {
  administrator,
  bodylessRead,
} from "../../middlewares/admin-request.js";
import type { AdminOverviewController } from "./admin-overview.controller.js";

export const adminOverviewRoutes = (
  controller: AdminOverviewController,
  authenticate: RequestHandler,
): Router => {
  const router = Router();
  router.use(...administrator(authenticate));
  router.get("/", ...bodylessRead(), controller.read);
  return router;
};
