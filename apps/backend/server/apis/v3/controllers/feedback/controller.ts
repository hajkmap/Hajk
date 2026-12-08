import type { Request, Response } from "express";
import log4js from "log4js";

import FeedbackService, {
  FeedbackError,
} from "../../services/feedback.service.ts";
import HttpStatusCodes from "../../../../common/http-status-codes.ts";
import { asyncHandler } from "../../utils/async-handler.ts";
import { adUserOf, userNameOf } from "../../utils/user-name.ts";

// Admin events are saved in a separate log file.
const ael = log4js.getLogger("adminEvent.v3");

/** Parses a JSON request body that may arrive as a string (text/plain). */
function parseJsonBody(body: unknown): unknown {
  if (typeof body !== "string") return body ?? {};
  try {
    return JSON.parse(body);
  } catch {
    throw new FeedbackError("Request body must be valid JSON.");
  }
}

/** Who sent the feedback: the AD user, else the logged in user's e-mail. */
function senderOf(req: Request, res: Response): string | undefined {
  return adUserOf(res) ?? req.user?.email;
}

class FeedbackController {
  submit = asyncHandler(async (req: Request, res: Response) => {
    const result = await FeedbackService.submit(
      parseJsonBody(req.body),
      senderOf(req, res),
      adUserOf(res),
      req.get("User-Agent")
    );
    res.status(HttpStatusCodes.CREATED).json(result);
  });

  list = asyncHandler(async (req: Request, res: Response) => {
    const entries = await FeedbackService.getAll(req.query.since);
    res.status(HttpStatusCodes.OK).json(entries);
  });

  stats = asyncHandler(async (_req: Request, res: Response) => {
    res.status(HttpStatusCodes.OK).json(await FeedbackService.getStats());
  });

  setAnswered = asyncHandler(async (req: Request, res: Response) => {
    const body = parseJsonBody(req.body) as { answered?: unknown };
    const entry = await FeedbackService.setAnswered(
      req.params.id,
      body?.answered,
      await userNameOf(req, res)
    );
    ael.info(
      `marked feedback ${entry.id} as ${entry.answered ? "answered" : "not answered"}.`
    );
    res.status(HttpStatusCodes.OK).json(entry);
  });

  deleteAll = asyncHandler(async (_req: Request, res: Response) => {
    const result = await FeedbackService.deleteAll();
    ael.info(`deleted all feedback (${result.deletedCount} entries).`);
    res.status(HttpStatusCodes.OK).json(result);
  });
}

export default new FeedbackController();
