import { Router } from "express";

import controller from "./controller.ts";

export default Router().get("/challenge", controller.challenge);
