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
import feedbackRouter from "./controllers/feedback/router.ts";
import captchaRouter from "./controllers/captcha/router.ts";

import restrictAdmin from "./middlewares/restrict.admin.ts";
import {
  adminLimiter,
  globalLimiter,
} from "../../common/middlewares/rate-limiter.ts";

export default Router()
  // Rate limiting for all routes. Proxies are mounted elsewhere and use their
  // own limiter. Expensive admin routes (database, AD lookups and feedback
  // handling) are also counted in the stricter admin tier.
  .use(globalLimiter)
  // Endpoints open to everyone (like API v2's /config, /ogc and /captcha).
  // What a user gets from /public still depends on their AD groups.
  .use("/healthz", healthRouter)
  .use("/public", publicRouter)
  .use("/ogc", ogcRouter)
  .use("/captcha", captchaRouter)
  // Posting feedback is open, reading it is admin-only, see the router.
  .use("/feedback", feedbackRouter)
  // Admin-only endpoints. restrictAdmin checks that the user is a member of a
  // group in RESTRICT_ADMIN_ACCESS_TO_AD_GROUPS, see its docs for details.
  // Note that the UPGRADE endpoint at /api/v3/websockets is not behind this
  // router, it does the same check itself (see common/websockets).
  .use("/active-directory", adminLimiter, restrictAdmin, activeDirectoryRouter)
  .use("/websockets", restrictAdmin, websocketsRouter)
  .use("/database", adminLimiter, restrictAdmin, databaseRouter)
  .use("/documents", restrictAdmin, documentsRouter)
  .use("/files", restrictAdmin, filesRouter)
  .use("/groups", restrictAdmin, groupsRouter)
  .use("/layers", restrictAdmin, layersRouter)
  .use("/maps", restrictAdmin, mapsRouter)
  .use("/presence", restrictAdmin, presenceRouter)
  .use("/projections", restrictAdmin, projectionsRouter)
  .use("/services", restrictAdmin, servicesRouter)
  .use("/themes", restrictAdmin, themesGlobalRouter)
  .use("/tools", restrictAdmin, toolsRouter);
