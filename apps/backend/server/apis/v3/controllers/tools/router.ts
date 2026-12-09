import * as express from "express";
import ToolsController from "./controller.ts";
import documentHandlerRouter from "../documenthandler/router.ts";

export default express
  .Router()
  .get("/", ToolsController.getTools)
  .get("/types", ToolsController.getToolTypes)
  .post("/", ToolsController.createTool)
  .patch("/:id", ToolsController.updateTool)
  .delete("/:id", ToolsController.deleteTool)
  // Admin-only, like the rest of /tools. The Client loads documents through
  // /public/maps/:mapName/documenthandler instead.
  .use("/:toolId/documenthandler", documentHandlerRouter)
  .get("/:toolName/maps", ToolsController.getMapsWithTool);
