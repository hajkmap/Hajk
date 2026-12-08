import type { NextFunction, Request, Response } from "express";

/**
 * Local accounts are not implemented, so this does not block the request.
 * `AUTH_ACTIVE` is still read at startup. AD lookup still restricts what
 * `AD_LOOKUP_ACTIVE` describes.
 */
export function isAuthenticated(
  _req: Request,
  _res: Response,
  next: NextFunction
) {
  next();
}
