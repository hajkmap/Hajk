import {
  createProxyMiddleware,
  responseInterceptor,
} from "http-proxy-middleware";
import log4js from "log4js";
import restrictFme, {
  checkFmeResponse,
  FME_MAP_HEADER,
} from "./restrict.fme.js";

// Grab a logger
const logger = log4js.getLogger("proxy.fmeServer.v2");

export default function fmeServerProxy(_err, _req, _res, _next) {
  if (process.env.AD_LOOKUP_ACTIVE !== "true") {
    logger.warn(
      "AD lookup is disabled, so the FME-server proxy can't check users or groups. Anyone can use the FME-server products that are configured in a map."
    );
  }

  const options = {
    target: process.env.FME_SERVER_BASE_URL,
    logger: logger,
    changeOrigin: true,
    secure: process.env.FME_SERVER_SECURE === "true", // should SSL certs be verified?
    on: {
      proxyReq: (proxyReq, req, _res) => {
        // We have to add an authorization header to the request
        // There are 2 possibilities: with TOKEN or with USER/PASS.
        const value = process.env.FME_SERVER_TOKEN
          ? `fmetoken token=${process.env.FME_SERVER_TOKEN}`
          : `Basic ${Buffer.from(
              `${process.env.FME_SERVER_USER}:${process.env.FME_SERVER_PASSWORD}`
            ).toString("base64")}`;
        proxyReq.setHeader("Authorization", value);
        // Only meant for restrictFme, FME-server doesn't need it.
        proxyReq.removeHeader(FME_MAP_HEADER);

        // restrictFme parses the body of some requests to check them, which consumes
        // the request stream. Send the parsed body, i.e. exactly what was checked.
        if (req.body !== undefined) {
          const body = JSON.stringify(req.body);
          proxyReq.setHeader("Content-Type", "application/json");
          proxyReq.setHeader("Content-Length", Buffer.byteLength(body));
          proxyReq.write(body);
        }
      },
      error: (err, _req, res) => {
        if (err) {
          logger.error(err);
          res.status(500).send("Request failed while proxying to FME-server.");
        }
      },
    },
    pathRewrite: (path, req) => {
      logger.debug(`${req.method} ${req.originalUrl} ~> ${path}`);
      return path;
    },
  };

  const proxy = createProxyMiddleware(options);

  // For job status, restrictFme must also check FME-server's response (that the job
  // belongs to a product the user can use). Those requests go through this proxy,
  // which buffers the response and checks it before it's sent to the client.
  const checkingProxy = createProxyMiddleware({
    ...options,
    selfHandleResponse: true,
    on: { ...options.on, proxyRes: responseInterceptor(checkFmeResponse) },
  });

  // The proxy adds the FME service account's credentials to every request, so
  // restrictFme must always run first. It only lets through the requests that
  // the FME tool needs, for products that the user is allowed to use.
  return [
    restrictFme,
    (req, res, next) =>
      res.locals.fmeCheckResponse
        ? checkingProxy(req, res, next)
        : proxy(req, res, next),
  ];
}
