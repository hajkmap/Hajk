import type { Prisma } from "@prisma/client";

/**
 * Tool options that name search or editing layers, and which kind each names.
 * A tool instance holds its own set of these layers; a map has the layers its
 * tools name, and the client gets only those. prisma/seed.js has the same
 * options in TOOL_OPTION_LAYER_REFS.
 */
export const TOOL_LAYER_REFS: Readonly<
  Record<string, Readonly<Record<string, "search" | "editing">>>
> = {
  search: { layers: "search" },
  edit: { activeServices: "editing" },
  attributeeditor: { activeServices: "editing" },
  collector: { serviceId: "editing" },
};

export interface ToolLayerIds {
  search: string[];
  editing: string[];
}

/**
 * The ids of the search and editing layers the tools name, each once, in the
 * order the tools name them. A reference is an id or an object with it as
 * `id`, alone or in a list.
 */
export function layerIdsNamedByTools(
  tools: readonly { type: string; options: unknown }[]
): ToolLayerIds {
  const ids = { search: new Set<string>(), editing: new Set<string>() };

  for (const tool of tools) {
    const refs = TOOL_LAYER_REFS[tool.type.toLowerCase()];
    const options = tool.options;
    if (!refs || !options || typeof options !== "object") continue;

    for (const [key, kind] of Object.entries(refs)) {
      const value = (options as Record<string, unknown>)[key];
      for (const ref of Array.isArray(value) ? value : [value]) {
        const id =
          ref && typeof ref === "object"
            ? (ref as Record<string, unknown>).id
            : ref;
        if (typeof id === "string" || typeof id === "number") {
          if (String(id) !== "") ids[kind].add(String(id));
        }
      }
    }
  }

  return { search: [...ids.search], editing: [...ids.editing] };
}

/**
 * A tool's options on a map: the tool instance's options with the map's own
 * (ToolsOnMaps.options) on top.
 */
export function mergeJsonObjects(
  base: Prisma.JsonValue,
  override: Prisma.JsonValue
): Prisma.JsonObject {
  const baseObj =
    base && typeof base === "object" && !Array.isArray(base)
      ? (base as Prisma.JsonObject)
      : {};
  const overrideObj =
    override && typeof override === "object" && !Array.isArray(override)
      ? (override as Prisma.JsonObject)
      : {};
  return { ...baseObj, ...overrideObj };
}
