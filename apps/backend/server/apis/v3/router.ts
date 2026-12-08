import { Router } from "express";

import activeDirectoryRouter from "./controllers/active-directory/router.ts";
import healthRouter from "./controllers/health/router.ts";
import databaseRouter from "./controllers/database/router.ts";
import documentsRouter from "./controllers/documents/router.ts";
import filesRouter from "./controllers/files/router.ts";
import groupsRouter from "./controllers/groups/router.ts";
import layersRouter from "./controllers/layers/router.ts";
import mapsRouter from "./controllers/maps/router.ts";
import ogcRouter from "./controllers/ogc/router.ts";
import presenceRouter from "./controllers/presence/router.ts";
import projectionsRouter from "./controllers/projections/router.ts";
import publicRouter from "./controllers/public/router.ts";
import servicesRouter from "./controllers/services/router.ts";
import themesGlobalRouter from "./controllers/themes/global.router.ts";
import toolsRouter from "./controllers/tools/router.ts";
import websocketsRouter from "./controllers/websockets/router.ts";

import { isAuthenticated } from "../../common/auth/is-authenticated.middleware.ts";
import { isAdmin } from "../../common/auth/is-admin.ts";

export default Router()
  .use("/healthz", healthRouter)
  .use("/public", isAuthenticated, publicRouter)
  .use("/ogc", isAuthenticated, ogcRouter)
  // AD group checks apply where restrictAdmin is mounted on these routers.
  .use("/active-directory", isAdmin, activeDirectoryRouter)
  .use("/websockets", isAdmin, websocketsRouter) // Note that UPGRADE endpoint at /api/v3/websockets is not behind this router, but rather directly in the websockets.ts file
  .use("/database", isAdmin, databaseRouter)
  .use("/documents", isAdmin, documentsRouter)
  .use("/files", isAdmin, filesRouter)
  .use("/groups", isAdmin, groupsRouter)
  .use("/layers", isAdmin, layersRouter)
  .use("/maps", isAdmin, mapsRouter)
  .use("/presence", isAdmin, presenceRouter)
  .use("/projections", isAdmin, projectionsRouter)
  .use("/services", isAdmin, servicesRouter)
  .use("/themes", isAdmin, themesGlobalRouter)
  .use("/tools", isAdmin, toolsRouter);
