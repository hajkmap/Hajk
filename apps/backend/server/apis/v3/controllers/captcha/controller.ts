import type { Request, Response } from "express";

import CaptchaService from "../../services/captcha.service.ts";
import HttpStatusCodes from "../../../../common/http-status-codes.ts";
import { asyncHandler } from "../../utils/async-handler.ts";

class CaptchaController {
  challenge = asyncHandler(async (_req: Request, res: Response) => {
    const challenge = await CaptchaService.getChallenge();
    // Each challenge may only be used once, so never cache them
    res.set("Cache-Control", "no-store");
    res.status(HttpStatusCodes.OK).json(challenge);
  });
}

export default new CaptchaController();
