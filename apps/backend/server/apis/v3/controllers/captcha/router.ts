import { Router } from "express";

import controller from "./controller.ts";
import { isAuthenticated } from "../../../../common/auth/is-authenticated.middleware.ts";

export default Router().get(
  "/challenge",
  isAuthenticated,
  controller.challenge
);
