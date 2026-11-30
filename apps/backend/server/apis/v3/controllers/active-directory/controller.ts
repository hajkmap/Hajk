import type { Request, Response } from "express";

import HttpStatusCodes from "../../../../common/http-status-codes.ts";
import { RouteError } from "../../../../common/classes.ts";
import ad from "../../services/activedirectory.service.ts";
import { asyncHandler } from "../../utils/async-handler.ts";
import { isAdLookupActive } from "../../utils/group-visibility.ts";

class ActiveDirectoryController {
  // Whether the backend looks users up in AD, so that the AD groups admin
  // gives maps, groups, layers and tools (visibleForGroups) apply.
  getStatus(_req: Request, res: Response) {
    res.status(HttpStatusCodes.OK).json({ lookupActive: isAdLookupActive() });
  }

  // Forgets the users and groups kept from AD, so that changed memberships
  // are read from AD again. Nothing is kept while the lookup is off.
  flush = asyncHandler(async (_req: Request, res: Response) => {
    if (!isAdLookupActive()) {
      res.status(HttpStatusCodes.OK).json({ flushed: false });
      return;
    }
    const result: unknown = await ad.flushStores();
    if (typeof result !== "string") {
      throw new RouteError(
        HttpStatusCodes.INTERNAL_SERVER_ERROR,
        "The AD cache could not be flushed."
      );
    }
    res.status(HttpStatusCodes.OK).json({ flushed: true });
  });
}

export default new ActiveDirectoryController();
