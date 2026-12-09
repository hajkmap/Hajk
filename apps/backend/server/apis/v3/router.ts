import { Router } from "express";

import activeDirectoryRouter from "./controllers/active-directory/router.ts";
import authRouter from "./controllers/auth/router.ts";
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
import usersRouter from "./controllers/users/router.ts";
import websocketsRouter from "./controllers/websockets/router.ts";
import feedbackRouter from "./controllers/feedback/router.ts";
import captchaRouter from "./controllers/captcha/router.ts";

import { isAuthenticated } from "../../common/auth/is-authenticated.middleware.ts";
import { isAdmin } from "../../common/auth/is-admin.ts";
import {
  adminLimiter,
  globalLimiter,
} from "../../common/middlewares/rate-limiter.ts";

export default Router()
  // Rate limiting for all routes. Proxies are mounted elsewhere and use their
  // own limiter. Expensive admin routes (database, AD lookups and feedback
  // handling) are also counted in the stricter admin tier.
  .use(globalLimiter)
  // The /auth and /healthz endpoints should always be accessible
  .use("/auth", authRouter)
  .use("/healthz", healthRouter)
  // All other endpoints require authentication
  .use("/public", isAuthenticated, publicRouter)
  .use("/ogc", isAuthenticated, ogcRouter)
  // Posting feedback and getting a captcha require authentication (like
  // /public). Reading feedback is admin-only, see the router.
  .use("/feedback", feedbackRouter)
  .use("/captcha", captchaRouter)
  // The admin endpoints require that the user is authenticated and has the admin role
  .use("/active-directory", adminLimiter, isAdmin, activeDirectoryRouter)
  .use("/websockets", isAdmin, websocketsRouter) // Note that UPGRADE endpoint at /api/v3/websockets is not behind this router, but rather directly in the websockets.ts file
  .use("/database", adminLimiter, isAdmin, databaseRouter)
  .use("/documents", isAdmin, documentsRouter)
  .use("/files", isAdmin, filesRouter)
  .use("/groups", isAdmin, groupsRouter)
  .use("/layers", isAdmin, layersRouter)
  .use("/maps", isAdmin, mapsRouter)
  .use("/presence", isAdmin, presenceRouter)
  .use("/projections", isAdmin, projectionsRouter)
  .use("/services", isAdmin, servicesRouter)
  .use("/themes", isAdmin, themesGlobalRouter)
  .use("/tools", isAdmin, toolsRouter)
  .use("/users", isAdmin, usersRouter);
