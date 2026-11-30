import Express from "express";
import log4js from "log4js";
import ConfigService from "../services/config.service.js";
import { InvalidPathError } from "../utils/safePath.js";
import restrictAdmin from "./restrict.admin.js";

const logger = log4js.getLogger("proxy.fmeServer.v2");

// The client's FmeServer tool sends the map it's used in with this header (see
// FME_MAP_HEADER in the client). Removed before the request is sent to FME-server.
export const FME_MAP_HEADER = "X-Hajk-Map";

// Path segment captured as repository or workspace (URL-encoded)
const SEG = "([^/]+)";

/**
 * The only FME requests that the proxy forwards. Anything else gets a 403.
 * Paths are relative to the proxy's mount point (/api/v2/fmeproxy). Both FME REST
 * API v3 (fmerest/v3) and v4 (fmeapiv4) are covered.
 *
 * access:
 *  - "product": repository and workspace in the path must belong to an FME-server
 *    product that the user can see in the map named in the FME_MAP_HEADER header.
 *  - "productOrAdmin": as "product", or the user passes restrictAdmin.
 *  - "productInBody": as "product", but repository and workspace are read from
 *    the JSON body (v4 job submit).
 *  - "job": the response (a job) must belong to a product that the user can see.
 *  - "anyProductOrAdmin": the user can see at least one product, or passes
 *    restrictAdmin. (The client lists repositories to find out which API version
 *    FME has, and Admin UI lists them to configure products.)
 *  - "admin": the user must pass restrictAdmin (same rule as the admin API).
 */
export const FME_ROUTES = [
  // Client: FME API version detection. Admin UI: list repositories.
  {
    method: "GET",
    path: `/fmerest/v3/repositories`,
    access: "anyProductOrAdmin",
  },
  {
    method: "GET",
    path: `/fmeapiv4/repositories`,
    access: "anyProductOrAdmin",
  },

  // Admin UI: list workspaces in a repository
  {
    method: "GET",
    path: `/fmerest/v3/repositories/${SEG}/items`,
    access: "admin",
  },
  {
    method: "GET",
    path: `/fmeapiv4/repositories/${SEG}/items`,
    access: "admin",
  },

  // Client and Admin UI: published parameters of a workspace
  {
    method: "GET",
    path: `/fmerest/v3/repositories/${SEG}/items/${SEG}/parameters`,
    access: "productOrAdmin",
  },
  {
    method: "GET",
    path: `/fmeapiv4/workspaces/${SEG}/${SEG}/parameters`,
    access: "productOrAdmin",
  },

  // Client: run a product
  {
    method: "POST",
    path: `/fmerest/v3/transformations/submit/${SEG}/${SEG}`,
    access: "product",
  },
  { method: "POST", path: `/fmeapiv4/jobs`, access: "productInBody" },
  { method: "POST", path: `/fmedatadownload/${SEG}/${SEG}`, access: "product" },
  { method: "POST", path: `/fmedataupload/${SEG}/${SEG}`, access: "product" },

  // Client: job status
  {
    method: "GET",
    path: `/fmerest/v3/transformations/jobs/id/(\\d+)`,
    access: "job",
  },
  { method: "GET", path: `/fmeapiv4/jobs/(\\d+)`, access: "job" },
].map((route) => ({ ...route, pattern: new RegExp(`^${route.path}/?$`) }));

/**
 * @summary Find the route in FME_ROUTES that matches the request.
 * @param {string} method HTTP method
 * @param {string} path Path relative to the proxy's mount point, without query string
 * @returns {{access: string, repository?: string, workspace?: string} | null}
 * repository and workspace are included (decoded) for routes that have them in the path.
 */
export function matchFmeRoute(method, path) {
  for (const route of FME_ROUTES) {
    if (route.method !== method) continue;
    const m = route.pattern.exec(path);
    if (!m) continue;

    if (!route.path.includes(SEG)) return { access: route.access };

    // Some admin routes only have a repository. We don't need it, but an
    // invalid segment must still make the route not match.
    const repository = decodeSegment(m[1]);
    const workspace = m[2] === undefined ? undefined : decodeSegment(m[2]);
    if (repository === null || workspace === null) return null;
    return { access: route.access, repository, workspace };
  }
  return null;
}

// Decode one path segment. Returns null if it can't be decoded or if the decoded
// value could change the path that FME-server sees (e.g. "%2F" or "..").
function decodeSegment(segment) {
  let decoded;
  try {
    decoded = decodeURIComponent(segment);
  } catch (_e) {
    return null;
  }
  if (/[/\\]/.test(decoded) || decoded === "." || decoded === "..") return null;
  return decoded;
}

/**
 * @summary Get the FME-server products that the user can see in a map.
 * @description Uses ConfigService.getMapConfig(map, user), so map access and the
 * visibleForGroups settings of the tool and of each product are applied exactly
 * as for the client UI. The client can name any map, but only gets access to
 * products that it could already use in that map (same idea as restrict.tool.js).
 * @param {string} map
 * @param {*} user
 * @returns {Promise<Array<object>>} Empty if the map is missing, unknown or not
 * available to the user.
 */
export async function getFmeProductsInMap(map, user) {
  if (typeof map !== "string" || map.trim() === "") return [];

  const config = await ConfigService.getMapConfig(map, user);
  if (config.error) {
    // Caused by the request (no access to the map, unknown map or invalid name)
    if (
      config.error.statusCode === 403 ||
      config.error.code === "ENOENT" ||
      config.error instanceof InvalidPathError
    ) {
      return [];
    }
    throw config.error; // Parse error, AD error…
  }

  return (config.tools ?? [])
    .filter((tool) => tool.type?.toLowerCase() === "fmeserver")
    .flatMap((tool) =>
      Array.isArray(tool.options?.products) ? tool.options.products : []
    );
}

const hasProduct = (products, repository, workspace) =>
  typeof repository === "string" &&
  typeof workspace === "string" &&
  products.some(
    (p) => p.repository === repository && p.workspace === workspace
  );

/**
 * @summary Get repository and workspace of a job returned by FME-server.
 * @description Uses the job's "repository" and "workspace" properties. Falls back
 * to v3's request.workspacePath ("repository/workspace.fmw", possibly quoted).
 * @returns {{repository?: string, workspace?: string}}
 */
export function getJobTarget(job) {
  if (
    typeof job?.repository === "string" &&
    typeof job?.workspace === "string"
  ) {
    return { repository: job.repository, workspace: job.workspace };
  }
  const path = job?.request?.workspacePath;
  if (typeof path === "string") {
    const parts = path.replace(/^"|"$/g, "").split("/");
    if (parts.length === 2)
      return { repository: parts[0], workspace: parts[1] };
  }
  return {};
}

// Parse the JSON body. The proxy runs before Express' body parsers, so we have
// to do it here. The proxy then sends req.body (see fme.server.proxy.js), i.e.
// exactly what was checked here.
function parseJsonBody(req, res) {
  const parser = Express.json({ limit: process.env.REQUEST_LIMIT || "100kb" });
  return new Promise((resolve, reject) =>
    parser(req, res, (err) => (err ? reject(err) : resolve(req.body)))
  );
}

/**
 * @summary Only let a request through to FME-server if it's one of FME_ROUTES and
 * the user is allowed to make it.
 * @description Must be placed in front of the FME-server proxy middleware. For job
 * status, FME-server's response must be checked too. Then a function is set on
 * res.locals.fmeCheckResponse, which the proxy must apply (see checkFmeResponse).
 */
export default async function restrictFme(req, res, next) {
  const user = res.locals.authUser;
  const deny = (reason) => {
    logger.warn(
      "Access to FME-server denied for %o: %s %s, map %o (%s)",
      user,
      req.method,
      req.path,
      req.get(FME_MAP_HEADER),
      reason
    );
    return res.sendStatus(403);
  };

  try {
    const route = matchFmeRoute(req.method, req.path);
    if (!route) return deny("request not allowed through the proxy");

    if (route.access === "admin") return restrictAdmin(req, res, next);

    const products = await getFmeProductsInMap(req.get(FME_MAP_HEADER), user);

    switch (route.access) {
      case "product":
        if (hasProduct(products, route.repository, route.workspace)) {
          return next();
        }
        return deny("no access to product");

      case "productOrAdmin":
        if (hasProduct(products, route.repository, route.workspace)) {
          return next();
        }
        return restrictAdmin(req, res, next);

      case "productInBody": {
        let body;
        try {
          body = await parseJsonBody(req, res);
        } catch (error) {
          return deny(`invalid body: ${error.message}`);
        }
        if (hasProduct(products, body?.repository, body?.workspace)) {
          return next();
        }
        return deny("no access to product");
      }

      case "job":
        // Don't bother FME-server if the user can't run anything at all.
        if (products.length === 0) return deny("no access to any product");
        res.locals.fmeCheckResponse = (job) => {
          const { repository, workspace } = getJobTarget(job);
          return hasProduct(products, repository, workspace);
        };
        return next();

      case "anyProductOrAdmin":
        if (products.length > 0) return next();
        return restrictAdmin(req, res, next);
    }

    return deny("unknown access rule");
  } catch (error) {
    logger.error(
      "Could not check access to FME-server for %s %s: %s",
      req.method,
      req.path,
      error.message
    );
    return res.sendStatus(500);
  }
}

/**
 * @summary Interceptor for http-proxy-middleware's responseInterceptor. Only lets
 * FME-server's response through if res.locals.fmeCheckResponse (set by restrictFme)
 * accepts it.
 * @description FME-server's error responses (e.g. unknown job) are forwarded as is.
 */
export async function checkFmeResponse(buffer, proxyRes, req, res) {
  if (proxyRes.statusCode < 200 || proxyRes.statusCode >= 300) return buffer;

  let allowed = false;
  try {
    allowed = res.locals.fmeCheckResponse(JSON.parse(buffer.toString("utf8")));
  } catch (_e) {
    // Not JSON: we can't check it, so it isn't forwarded.
  }
  if (allowed) return buffer;

  logger.warn(
    "Access to FME-server denied for %o: %s %s (response not allowed)",
    res.locals.authUser,
    req.method,
    req.path
  );
  res.statusCode = 403;
  res.statusMessage = "Forbidden";
  res.setHeader("content-type", "text/plain; charset=utf-8");
  return "Forbidden";
}
