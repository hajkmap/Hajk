import log4js from "./hajk-logger.ts";

const logger = log4js.getLogger("hajk.dotenv");

// Small helpers for reading typed values from .env, with fallbacks.

/**
 * Grabs a boolean from .env, with a fallback. "1" and "true" (in any case)
 * are true. An empty or missing value gives the fallback.
 */
export function grabBoolean(name: string, defaultValue: boolean): boolean {
  const value = process.env[name]?.trim();
  if (!value) return defaultValue;
  return value === "1" || value.toLowerCase() === "true";
}

/**
 * Grabs a positive integer from .env, with a fallback that's also used (and
 * logged) if the value is invalid.
 */
export function grabPositiveInt(name: string, defaultValue: number): number {
  const raw = process.env[name];
  const value = Number.parseInt(raw ?? "");
  if (Number.isInteger(value) && value > 0) return value;
  if (raw !== undefined && raw !== "") {
    logger.warn(
      `Invalid value for ${name} in .env: "${raw}". Falling back to ${defaultValue}.`
    );
  }
  return defaultValue;
}

/**
 * Splits a list from .env on commas and/or whitespace.
 *
 * @returns An empty array if the variable is missing.
 */
export function grabList(name: string): string[] {
  return (process.env[name] || "").split(/[\s,]+/).filter((v) => v.length > 0);
}
