export function parseNumberList(text: string): number[] | null {
  const numbers = text
    .split(",")
    .map((part) => parseFloat(part.trim()))
    .filter((n) => Number.isFinite(n));
  return numbers.length > 0 ? numbers : null;
}

export function formatNumberList(value: unknown): string {
  return Array.isArray(value) ? value.join(", ") : "";
}

export function parseTerrainBreakpoints(
  text: string,
): Record<string, number> | null {
  const result: Record<string, number> = {};
  text.split(",").forEach((part) => {
    const trimmed = part.trim();
    const separator = trimmed.indexOf(":");
    if (separator === -1) return;
    const zoom = parseFloat(trimmed.slice(0, separator));
    const terrainZoom = parseFloat(trimmed.slice(separator + 1));
    if (Number.isFinite(zoom) && Number.isFinite(terrainZoom)) {
      result[String(Math.trunc(zoom))] = terrainZoom;
    }
  });
  return Object.keys(result).length > 0 ? result : null;
}

export function formatTerrainBreakpoints(value: unknown): string {
  if (!value || typeof value !== "object" || Array.isArray(value)) return "";
  return Object.keys(value)
    .sort((a, b) => Number(a) - Number(b))
    .map((zoom) => `${zoom}:${(value as Record<string, number>)[zoom]}`)
    .join(", ");
}

export function storedNumber(raw: string): number | null {
  if (raw === "") return null;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : null;
}

/** Plain base64 as the legacy admin stored it; undecodable values are shown as-is. */
export function decodeInstruction(value: unknown): string {
  if (typeof value !== "string" || !value) return "";
  try {
    return atob(value);
  } catch {
    return value;
  }
}

/** Null when the text has characters plain base64 can't hold (outside Latin-1). */
export function encodeInstruction(text: string): string | null {
  try {
    return btoa(text);
  } catch {
    return null;
  }
}

/** An id from stored options as text, or null when it isn't a string or number. */
export function optionId(value: unknown): string | null {
  return typeof value === "string" || typeof value === "number"
    ? String(value)
    : null;
}

/** A layer of a tool instance, and the groups that may use it there. */
export interface ToolLayer {
  id: string;
  visibleForGroups?: string[];
}

/**
 * A tool option that lists layers (search `layers`, edit `activeServices`),
 * read leniently: old configs also give bare ids.
 */
export function toolLayersOf(value: unknown): ToolLayer[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (typeof item === "string" || typeof item === "number") {
      return [{ id: String(item), visibleForGroups: [] }];
    }
    if (!item || typeof item !== "object") return [];
    const layer = item as { id?: unknown; visibleForGroups?: unknown };
    const id = optionId(layer.id);
    if (id === null) return [];
    return [
      {
        id,
        visibleForGroups: Array.isArray(layer.visibleForGroups)
          ? layer.visibleForGroups.map(String)
          : [],
      },
    ];
  });
}

/** The search tool's `selectedSources`: ids of WMS display layers. */
export function searchSourcesOf(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((id) => typeof id === "string" || typeof id === "number")
    .map(String);
}
