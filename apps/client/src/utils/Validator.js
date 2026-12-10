export const isValidLayerId = (id) => {
  return (
    !Number.isNaN(Number(id)) || // A Hajk layer is considered valid if it's ID is either a Number…
    /^[a-f0-9]{32}$/i.test(id) || // … or a MD5 string (default in the first versions of NodeJS backend)…
    /^[a-z0-9]{6,8}$/i.test(id) || // … or a 6 to 8 characters long alphanumeric string (default in NodeJS backend's API v1/v2)…
    // … or a cuid (API v3). A layer placed more than once on a map gets its
    // group's id appended after "~" for each further placement.
    /^c[a-z0-9]{24}(~[a-z0-9-]+)*$/i.test(id)
  );
};

/**
 * @summary Use the built-in URL constructor and try/catch to see if the
 * provided argument is a valid URL.
 * @description The clever use of try/catch makes it possible to supply
 * argument of any type, including Array, objects, undefined, etc. Syntax
 * error will be caught and false returned in those cases.
 * @param {any} urlString
 * @returns {boolean} True if URL constructor created a URL instance, false otherwise
 */
export const isValidUrl = (urlString) => {
  try {
    return Boolean(new URL(urlString));
  } catch (_e) {
    return false;
  }
};
