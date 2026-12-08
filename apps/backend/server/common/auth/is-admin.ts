import type { NextFunction, Request, Response } from "express";

/**
 * Admin routes stay mounted behind this middleware. Local roles are not
 * implemented; AD group checks still apply where `restrictAdmin` is mounted,
 * using `AD_LOOKUP_ACTIVE` and `RESTRICT_ADMIN_ACCESS_TO_AD_GROUPS` from .env.
 */
export function isAdmin(_req: Request, _res: Response, next: NextFunction) {
  next();
}
