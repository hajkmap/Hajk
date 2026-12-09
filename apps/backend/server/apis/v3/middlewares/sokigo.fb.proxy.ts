import type { Request } from "express";
import { createProxyMiddleware } from "http-proxy-middleware";
import log4js from "log4js";

// Grab a logger
const logger = log4js.getLogger("proxy.sokigo.v3");

export default function sokigoFBProxy() {
  return createProxyMiddleware<Request>({
    target: process.env.FB_SERVICE_BASE_URL,
    logger: logger,
    pathRewrite: (originalPath, req) => {
      // Express has already removed the mount path (/api/v3/fbproxy), but we
      // remove it here as well, to be on the safe side. Then split on "?" to
      // separate any query params.
      const segments = originalPath.replace("/api/v3/fbproxy", "").split("?");

      // The path part is the first segment, prior "?"
      const path = segments[0];
      let query = `?Database=${process.env.FB_SERVICE_DB}&User=${process.env.FB_SERVICE_USER}&Password=${process.env.FB_SERVICE_PASS}`;

      // If there was another segment, it was the query string that we should preserve
      query = segments[1] ? query + "&" + segments[1] : query;

      logger.debug(`${req.method} ${originalPath} ~> ${path}${query}`);
      return path + query;
    },
    on: {
      error: (err) => {
        logger.error(err);
      },
    },
  });
}
