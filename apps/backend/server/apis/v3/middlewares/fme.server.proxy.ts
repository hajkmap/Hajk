import type { Request, Response } from "express";
import { createProxyMiddleware } from "http-proxy-middleware";
import log4js from "log4js";

// Grab a logger
const logger = log4js.getLogger("proxy.fmeServer.v3");

export default function fmeServerProxy() {
  return createProxyMiddleware<Request, Response>({
    target: process.env.FME_SERVER_BASE_URL,
    logger: logger,
    changeOrigin: true,
    secure: process.env.FME_SERVER_SECURE === "true", // should SSL certs be verified?
    // Express has already removed the mount path (/api/v3/fmeproxy), so the
    // path is forwarded as-is. We only log it.
    pathRewrite: (path, req) => {
      logger.debug(`${req.method} ${req.originalUrl} ~> ${path}`);
      return path;
    },
    on: {
      proxyReq: (proxyReq) => {
        // We have to add an authorization header to the request
        proxyReq.setHeader(
          "Authorization",
          `Basic ${Buffer.from(
            `${process.env.FME_SERVER_USER}:${process.env.FME_SERVER_PASSWORD}`
          ).toString("base64")}`
        );
      },
      error: (err, _req, res) => {
        logger.error(err);
        // res is a Socket for failed WebSocket upgrades, which we don't proxy.
        if ("status" in res && !res.headersSent) {
          res.status(500).send("Request failed while proxying to FME-server.");
        }
      },
    },
  });
}
