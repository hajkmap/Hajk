import * as express from "express";
import controller from "./controller.ts";

export default express
  .Router()
  .get("/", controller.getStatus)
  .post("/flush", controller.flush);
