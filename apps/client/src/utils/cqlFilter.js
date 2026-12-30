// Helpers for combining an admin-configured ("locked") CQL filter with the
// filter that a user builds in the LayerSwitcher's attribute filter.

function clean(cql) {
  return typeof cql === "string" ? cql.trim() : "";
}

/**
 * Combine the locked base filter with a user filter. The base filter is always
 * kept, so the user can only narrow the result down.
 */
export function combineCqlFilters(baseCql, userCql) {
  const base = clean(baseCql);
  const user = clean(userCql);
  if (!base) return user || undefined;
  if (!user || user === base) return base;
  if (user.startsWith(`(${base}) AND `)) return user;
  return `(${base}) AND (${user})`;
}

/**
 * Return the part of an active CQL filter that the user added on top of the
 * locked base filter.
 */
export function stripBaseCqlFilter(activeCql, baseCql) {
  const active = clean(activeCql);
  const base = clean(baseCql);
  if (!base) return active;
  if (active === base) return "";
  const prefix = `(${base}) AND `;
  if (!active.startsWith(prefix)) return active;
  const rest = active.slice(prefix.length).trim();
  return rest.startsWith("(") && rest.endsWith(")") ? rest.slice(1, -1) : rest;
}
