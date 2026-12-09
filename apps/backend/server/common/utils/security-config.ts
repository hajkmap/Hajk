import type { CorsOptions } from "cors";
import helmet, { type HelmetOptions } from "helmet";

import log4js from "./hajk-logger.ts";
import { grabBoolean, grabList } from "./dot-env-helpers.ts";

const logger = log4js.getLogger("hajk.security");

// Builds the options for the CORS and Helmet middlewares from .env. See the
// SECURITY HEADERS section in .env.example for a description of each setting.

const CSP_MODES = ["off", "report-only", "enforce"];

type CspDirectives = Record<string, string[] | null>;
type CspOptions = Exclude<HelmetOptions["contentSecurityPolicy"], boolean>;

/**
 * Parses CSP_DIRECTIVES, e.g. "img-src 'self' data:; connect-src 'self' https:",
 * into the format Helmet expects. A directive prefixed with "-" (e.g.
 * "-upgrade-insecure-requests") removes that directive from Helmet's defaults.
 */
function parseCspDirectives(): CspDirectives {
  const directives: CspDirectives = {};
  (process.env.CSP_DIRECTIVES || "")
    .split(";")
    .map((d) => d.trim().split(/\s+/))
    .filter(([name]) => name)
    .forEach(([name, ...values]) => {
      if (name.startsWith("-")) {
        directives[name.slice(1)] = null;
      } else {
        directives[name] = values;
      }
    });
  return directives;
}

/**
 * Options for the cors middleware.
 *
 * With an explicit list of origins, credentials (i.e. the session cookie that
 * Admin relies on) are allowed unless CORS_ALLOW_CREDENTIALS=false. Browsers
 * never allow credentials together with "*", so then they're never allowed.
 */
export function getCorsOptions(): CorsOptions {
  const origins = grabList("CORS_ALLOWED_ORIGINS");
  const allowCredentials = grabBoolean("CORS_ALLOW_CREDENTIALS", true);

  const options: CorsOptions = {
    optionsSuccessStatus: 200, // some legacy browsers (IE11, various SmartTVs) choke on 204
  };

  if (origins.length === 0 || origins.includes("*")) {
    options.origin = "*";
    if (process.env.CORS_ALLOW_CREDENTIALS && allowCredentials) {
      logger.warn(
        "CORS_ALLOW_CREDENTIALS is ignored because CORS_ALLOWED_ORIGINS allows any origin. Browsers don't allow credentials together with a wildcard origin, so authentication from other origins won't work."
      );
    }
    logger.debug("[CORS] Allowing requests from any origin");
  } else {
    options.origin = origins;
    if (allowCredentials) options.credentials = true;
    logger.info(
      "[CORS] Allowing requests from %o%s",
      origins,
      allowCredentials ? " (with credentials)" : ""
    );
  }

  return options;
}

/**
 * Options for the Content-Security-Policy part of Helmet.
 */
function getCspOptions(): CspOptions | false {
  let mode = process.env.CSP_MODE?.trim().toLowerCase() || "off";
  if (!CSP_MODES.includes(mode)) {
    logger.warn(
      "Invalid CSP_MODE %o, expected one of %o. Falling back to %o.",
      mode,
      CSP_MODES,
      "off"
    );
    mode = "off";
  }

  const frameAncestors = grabList("CSP_FRAME_ANCESTORS");

  if (mode === "off") {
    if (frameAncestors.length === 0) {
      logger.debug("[CSP] Disabled");
      return false;
    }
    // No CSP besides the embedding restriction
    logger.info("[CSP] Only frame-ancestors is set: %o", frameAncestors);
    return {
      useDefaults: false,
      directives: {
        "default-src":
          helmet.contentSecurityPolicy.dangerouslyDisableDefaultSrc,
        "frame-ancestors": frameAncestors,
      },
    };
  }

  const directives: CspDirectives = {
    // Helmet's default is 'self', which would stop other pages from
    // embedding our maps. Keep them embeddable unless told otherwise.
    "frame-ancestors": frameAncestors.length > 0 ? frameAncestors : ["*"],
    ...parseCspDirectives(),
  };
  logger.info(
    "[CSP] Mode %o, directives on top of Helmet's defaults: %o",
    mode,
    directives
  );
  return {
    useDefaults: true,
    directives,
    reportOnly: mode === "report-only",
  };
}

/**
 * Options for the helmet middleware.
 */
export function getHelmetOptions(): HelmetOptions {
  const options: HelmetOptions = {
    contentSecurityPolicy: getCspOptions(),
    crossOriginResourcePolicy: {
      policy: "cross-origin",
    },
    // X-Frame-Options can't allow a list of sites, so we never send it.
    // Embedding is controlled with CSP_FRAME_ANCESTORS instead.
    frameguard: false,
  };

  if (!grabBoolean("HSTS_ENABLED", true)) {
    options.strictTransportSecurity = false;
    logger.info("[HSTS] Disabled");
  } else if (!grabBoolean("HSTS_INCLUDE_SUBDOMAINS", true)) {
    options.strictTransportSecurity = { includeSubDomains: false };
    logger.info("[HSTS] Not including subdomains");
  }

  return options;
}
