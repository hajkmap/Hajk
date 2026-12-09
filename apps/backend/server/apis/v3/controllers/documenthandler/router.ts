import * as express from "express";
import controller from "./controller.ts";
import { validatePayload } from "../../middlewares/payload.validation.ts";
import {
  FolderCreateSchema,
  FolderRenameSchema,
  DocumentCreateSchema,
  DocumentSaveSchema,
  DocumentMoveSchema,
} from "../../schemas/document.schemas.ts";

// Sub-router for /:folder/documents — mergeParams inherits :toolId and :folder
const documentsRouter = express.Router({ mergeParams: true });
documentsRouter
  .get("/", controller.getDocuments)
  .get("/:name", controller.getDocument)
  .post("/", validatePayload(DocumentCreateSchema), controller.createDocument)
  .put("/:name", validatePayload(DocumentSaveSchema), controller.saveDocument)
  .patch(
    "/:name/move",
    validatePayload(DocumentMoveSchema),
    controller.moveDocument
  )
  .delete("/:name", controller.deleteDocument);

// Main router mounted at /tools/:toolId/documenthandler — mergeParams inherits :toolId
export default express
  .Router({ mergeParams: true })
  .get("/folders", controller.getFolders)
  .post(
    "/folders",
    validatePayload(FolderCreateSchema),
    controller.createFolder
  )
  .put(
    "/folders/:folder",
    validatePayload(FolderRenameSchema),
    controller.renameFolder
  )
  .delete("/folders/:folder", controller.deleteFolder)
  // Load endpoints — order matters: /load/:folder/:name before /load/:name
  .get("/load/:folder/:name", controller.loadDocumentInFolder)
  .get("/load/:name", controller.loadDocumentRoot)
  .use("/folders/:folder/documents", documentsRouter);
