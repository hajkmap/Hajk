import { Router } from "express";

import controller from "./controller.ts";
import { isAuthenticated } from "../../../../common/auth/is-authenticated.middleware.ts";
import { isAdmin } from "../../../../common/auth/is-admin.ts";
import {
  adminLimiter,
  feedbackLimiter,
} from "../../../../common/middlewares/rate-limiter.ts";

// Anyone who may use the Client may send feedback (POST). Reading and
// handling the feedback is for admins only.
export default Router()
  .post("/", isAuthenticated, feedbackLimiter, controller.submit)
  .use(adminLimiter, isAdmin) // All routes that follow are admin-only!
  .get("/", controller.list)
  .get("/stats", controller.stats)
  .patch("/:id", controller.setAnswered)
  .delete("/", controller.deleteAll);
