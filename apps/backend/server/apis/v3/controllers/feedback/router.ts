import { Router } from "express";

import controller from "./controller.ts";
import restrictAdmin from "../../middlewares/restrict.admin.ts";
import {
  adminLimiter,
  feedbackLimiter,
} from "../../../../common/middlewares/rate-limiter.ts";

// Anyone who may use the Client may send feedback (POST). Reading and
// handling the feedback is for admins only.
export default Router()
  .post("/", feedbackLimiter, controller.submit)
  .use(adminLimiter, restrictAdmin) // All routes that follow are admin-only!
  .get("/", controller.list)
  .get("/stats", controller.stats)
  .patch("/:id", controller.setAnswered)
  .delete("/", controller.deleteAll);
