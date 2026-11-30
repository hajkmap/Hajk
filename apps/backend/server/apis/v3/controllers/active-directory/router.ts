import * as express from "express";
import controller from "./controller.ts";
import restrictAdmin from "../../middlewares/restrict.admin.ts";

export default express
  .Router()
  .get("/", controller.getStatus)
  .post("/flush", restrictAdmin, controller.flush);
