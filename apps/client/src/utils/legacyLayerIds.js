/**
 * Layer ids from before API v3. v3 gives every layer a new id, but links (`l=`,
 * `gl=`), bookmarks, favorites and documents made earlier hold the old ones
 * (the ids in v2's layers.json). The map config brings a table from old id to
 * new id for the map's layers (`mapConfig.legacyLayerIds`), and every place
 * that reads layer ids from outside the config runs them through here.
 *
 * An id the table doesn't have is returned as it is, so current ids and
 * configs without the table (API v2) are unaffected.
 */

let legacyLayerIds = new Map();

/**
 * Sets the table, from the map config. Call once, before any ids are read.
 * @param {Record<string, string> | undefined} table Old id -> new id.
 */
export function setLegacyLayerIds(table) {
  legacyLayerIds =
    table && typeof table === "object" && !Array.isArray(table)
      ? new Map(Object.entries(table).map(([old, id]) => [old, String(id)]))
      : new Map();
}

/**
 * The current id of a layer named by `id`. Also takes a sublayer address
 * (`"layerId:subLayerId"`): its layer part is resolved.
 * @param {string} id
 * @returns {string}
 */
export function resolveLayerId(id) {
  if (typeof id !== "string" && typeof id !== "number") return id;
  const text = String(id);
  const current = legacyLayerIds.get(text);
  if (current !== undefined) return current;
  const separator = text.indexOf(":");
  if (separator > 0) {
    const layer = legacyLayerIds.get(text.slice(0, separator));
    if (layer !== undefined) return layer + text.slice(separator);
  }
  return text;
}

/**
 * The `l` parameter (comma-separated layer ids, a label style shown as an
 * `_l` suffix) with current ids.
 * @param {string | null | undefined} layers
 * @returns {string | null | undefined}
 */
export function resolveLayersParam(layers) {
  if (typeof layers !== "string" || legacyLayerIds.size === 0) return layers;
  return layers
    .split(",")
    .map((id) => {
      if (legacyLayerIds.has(id)) return legacyLayerIds.get(id);
      return id.endsWith("_l") && legacyLayerIds.has(id.slice(0, -2))
        ? `${legacyLayerIds.get(id.slice(0, -2))}_l`
        : id;
    })
    .join(",");
}

/**
 * The `gl` parameter (group layer id -> its visible sublayers), parsed, with
 * current ids as keys.
 * @param {Record<string, unknown>} groupLayers
 * @returns {Record<string, unknown>}
 */
export function resolveGroupLayers(groupLayers) {
  if (
    !groupLayers ||
    typeof groupLayers !== "object" ||
    legacyLayerIds.size === 0
  ) {
    return groupLayers;
  }
  return Object.fromEntries(
    Object.entries(groupLayers).map(([id, subLayers]) => [
      resolveLayerId(id),
      subLayers,
    ])
  );
}

/**
 * The `gl` parameter as text (stringified JSON), with current ids. Text that
 * isn't JSON is returned as it is, for the caller to handle as before.
 * @param {string | null | undefined} groupLayers
 * @returns {string | null | undefined}
 */
export function resolveGroupLayersParam(groupLayers) {
  if (typeof groupLayers !== "string" || legacyLayerIds.size === 0) {
    return groupLayers;
  }
  try {
    return JSON.stringify(resolveGroupLayers(JSON.parse(groupLayers)));
  } catch {
    return groupLayers;
  }
}
