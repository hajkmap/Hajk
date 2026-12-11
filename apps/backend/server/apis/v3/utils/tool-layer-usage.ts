import prisma from "../../../common/prisma.ts";
import { layerIdsNamedByTools, mergeJsonObjects } from "./tool-layer-refs.ts";

/** A search or editing layer that a tool names, on a map that has the tool. */
export interface ToolLayerUse {
  layerId: string;
  kind: "search" | "editing";
  map: { id: number; name: string };
  tool: { id: number; type: string; internalName: string | null };
}

/**
 * Where tools use search and editing layers: one entry per layer, map and
 * tool, for the tools active on a map (the ones Client gets), with the map's
 * own options on top of the tool's. Deleted layers, maps and tools are left
 * out. A map's search and editing layers are exactly these (see
 * tool-layer-refs.ts). Without `mapNames`, all maps.
 */
export async function getToolLayerUses(
  mapNames?: readonly string[]
): Promise<ToolLayerUse[]> {
  const [entries, searchLayers, editingLayers] = await Promise.all([
    prisma.toolsOnMaps.findMany({
      where: {
        active: true,
        map: { deletedAt: null },
        tool: { deletedAt: null },
        ...(mapNames ? { mapName: { in: [...mapNames] } } : {}),
      },
      select: {
        options: true,
        map: { select: { id: true, name: true } },
        tool: {
          select: { id: true, type: true, internalName: true, options: true },
        },
      },
    }),
    prisma.searchLayer.findMany({
      where: { deletedAt: null },
      select: { id: true },
    }),
    prisma.editingLayer.findMany({
      where: { deletedAt: null },
      select: { id: true },
    }),
  ]);
  const existing = {
    search: new Set(searchLayers.map((layer) => layer.id)),
    editing: new Set(editingLayers.map((layer) => layer.id)),
  };

  const uses: ToolLayerUse[] = [];
  for (const entry of entries) {
    const { options: toolOptions, ...tool } = entry.tool;
    const ids = layerIdsNamedByTools([
      {
        type: tool.type,
        options: mergeJsonObjects(toolOptions, entry.options),
      },
    ]);
    for (const kind of ["search", "editing"] as const) {
      for (const layerId of ids[kind]) {
        if (existing[kind].has(layerId)) {
          uses.push({ layerId, kind, map: entry.map, tool });
        }
      }
    }
  }
  return uses;
}
