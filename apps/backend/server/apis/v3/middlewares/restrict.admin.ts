import log4js from "log4js";
import ad from "../services/activedirectory.service.ts";
import type { NextFunction, Request, Response } from "express";

const logger = log4js.getLogger("router.v3");

/**
 * Decides if a user may use admin-only endpoints. Works like restrictAdmin
 * in API v2:
 *
 * - AD lookup off and RESTRICT_ADMIN_ACCESS_TO_AD_GROUPS empty: allowed.
 * - AD lookup off but RESTRICT_ADMIN_ACCESS_TO_AD_GROUPS set: forbidden. The
 *   sysadmin wants admin access restricted, but we can't check any groups.
 * - AD lookup on but RESTRICT_ADMIN_ACCESS_TO_AD_GROUPS empty: misconfigured.
 * - AD lookup on: allowed if the user is in at least one of the groups.
 *
 * @param user The user name read from the request header (res.locals.authUser)
 * @param target What is being accessed, used in logs
 * @returns The HTTP status to answer with, 200 meaning access is granted
 */
export async function checkAdminAccess(
  user: string | undefined,
  target: string
): Promise<200 | 403 | 500> {
  const adminGroups = process.env.RESTRICT_ADMIN_ACCESS_TO_AD_GROUPS?.trim();

  if (process.env.AD_LOOKUP_ACTIVE !== "true") {
    if (!adminGroups) {
      logger.warn(
        "Access to admin-only endpoint allowed because AD lookup is disabled! Please be aware that this scenario is highly insecure.\n\nIf you run this in production, you can still restrict access to admin-only endpoints by setting RESTRICT_ADMIN_ACCESS_TO_AD_GROUPS to any value."
      );
      return 200;
    }

    logger.warn(
      "Access to admin-only endpoint restricted even though AD lookup is disabled.\nReason: RESTRICT_ADMIN_ACCESS_TO_AD_GROUPS has a value, which indicates that sysadmin wants to restrict admin access."
    );
    return 403;
  }

  // AD lookup is active, so we need to know which groups give admin access.
  if (!adminGroups) {
    logger.error(
      "Cannot verify admin access because no admin group is specified in config. Make sure that RESTRICT_ADMIN_ACCESS_TO_AD_GROUPS is set in .env."
    );
    return 500;
  }

  logger.debug(
    "Access to admin endpoints is limited to the following groups: '%s'. Checking if user '%s' is member in any of them.",
    adminGroups,
    user
  );

  for (const group of adminGroups.split(",")) {
    if ((await ad.isUserMemberOf(user, group)) === true) {
      logger.debug(
        "'%s' is member of '%s' which gives access to '%s'. Access to admin granted.",
        user,
        group,
        target
      );
      return 200;
    }
  }

  logger.warn(
    "Access to admin forbidden. %o is not member of %o.",
    user,
    adminGroups
  );
  return 403;
}

/**
 * Middleware for admin-only routes. Lets the request through if
 * checkAdminAccess() grants access, else answers with 403 (or 500 if
 * misconfigured).
 */
export default async function restrictAdmin(
  req: Request,
  res: Response,
  next: NextFunction
) {
  logger.trace("Attempt to access admin-only API endpoint");

  const status = await checkAdminAccess(res.locals.authUser, req.originalUrl);

  if (status === 200) {
    next();
    return;
  }

  res.sendStatus(status);
}
