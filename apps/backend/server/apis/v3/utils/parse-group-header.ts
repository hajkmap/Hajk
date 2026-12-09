import log4js from "log4js";

const logger = log4js.getLogger("service.auth.v3");

export const DEFAULT_GROUP_DELIMITER = ",";

/**
 * Reads the group delimiter from AD_TRUSTED_GROUP_HEADER_DELIMITER.
 *
 * Falls back to "," if not set, or if the value is whitespace only (group
 * names may contain spaces, so splitting on them would break names).
 */
export function getGroupDelimiter(): string {
  const value = process.env.AD_TRUSTED_GROUP_HEADER_DELIMITER;
  if (value === undefined || value.length === 0) {
    return DEFAULT_GROUP_DELIMITER;
  }

  if (value.trim().length === 0) {
    logger.error(
      'AD_TRUSTED_GROUP_HEADER_DELIMITER="%s" can\'t be used as delimiter. Falling back to "%s".',
      value,
      DEFAULT_GROUP_DELIMITER
    );
    return DEFAULT_GROUP_DELIMITER;
  }

  return value;
}

/**
 * Splits a group header value into group names.
 *
 * Everything between delimiters is used as the group name, only leading and
 * trailing whitespace is trimmed.
 *
 * @returns Trimmed, unique, non-empty group names.
 */
export function parseGroupHeader(
  value: unknown,
  delimiter: string = DEFAULT_GROUP_DELIMITER
): string[] {
  if (typeof value !== "string") {
    return [];
  }

  return [
    ...new Set(
      value
        .split(delimiter)
        .map((group) => group.trim())
        .filter(Boolean)
    ),
  ];
}
