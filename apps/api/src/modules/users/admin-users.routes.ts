import { Router, type RequestHandler } from "express";

import {
  adminUserNoteInputSchema,
  adminUserParamsSchema,
  adminUserQuerySchema,
  adminUserStatusInputSchema,
} from "@fury/contracts";

import {
  administrator,
  bodylessRead,
  adminWrite,
} from "../../middlewares/admin-request.js";
import type { AdminUsersController } from "./admin-users.controller.js";

export const adminUsersRoutes = (
  controller: AdminUsersController,
  authenticate: RequestHandler,
): Router => {
  const router = Router();
  router.use(...administrator(authenticate));
  const params = adminUserParamsSchema;
  router.get(
    "/",
    ...bodylessRead({ query: adminUserQuerySchema }),
    controller.list,
  );
  router.get("/:userId", ...bodylessRead({ params }), controller.detail);
  router.post(
    "/:userId/notes",
    ...adminWrite({ params, body: adminUserNoteInputSchema }),
    controller.addNote,
  );
  router.patch(
    "/:userId/status",
    ...adminWrite({ params, body: adminUserStatusInputSchema }),
    controller.changeStatus,
  );
  return router;
};
