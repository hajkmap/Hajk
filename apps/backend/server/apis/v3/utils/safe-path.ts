import path from "path";

import HttpStatusCodes from "../../../common/http-status-codes.ts";
import { RouteError } from "../../../common/classes.ts";

/**
 * Thrown when a user-supplied value can't be safely used as (part of) a
 * filesystem path. The error handler responds with 400.
 */
export class InvalidPathError extends RouteError {
  public constructor(message = "Invalid path.") {
    super(HttpStatusCodes.BAD_REQUEST, message);
    this.name = "InvalidPathError";
  }
}

/**
 * Ensures that a value is a single, plain path segment, e.g. a file name.
 *
 * Deliberately permissive regarding which characters are allowed, but rejects
 * anything that could change directory: path separators, "." and "..", NUL
 * bytes and absolute paths.
 *
 * @returns The segment, unchanged.
 */
export function assertSafeSegment(segment: unknown): string {
  if (
    typeof segment !== "string" ||
    segment.length === 0 ||
    segment === "." ||
    segment === ".." ||
    /[/\\\0]/.test(segment) ||
    path.isAbsolute(segment)
  ) {
    throw new InvalidPathError("Invalid path segment.");
  }
  return segment;
}

/**
 * Resolves segments against baseDir and makes sure that the result stays
 * strictly inside baseDir.
 *
 * @returns Absolute, resolved path.
 */
export function resolvePathUnder(baseDir: string, ...segments: string[]) {
  if (segments.some((s) => path.isAbsolute(String(s ?? "")))) {
    throw new InvalidPathError("Invalid path segment.");
  }

  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(resolvedBase, ...segments);
  const rel = path.relative(resolvedBase, resolvedTarget);

  if (
    rel === "" ||
    rel === ".." ||
    rel.startsWith(`..${path.sep}`) ||
    path.isAbsolute(rel)
  ) {
    throw new InvalidPathError("Path escapes allowed base directory.");
  }

  return resolvedTarget;
}
