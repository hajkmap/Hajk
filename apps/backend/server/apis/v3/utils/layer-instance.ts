import type { Prisma } from "@prisma/client";

/** Active (non-deleted) layer filter for LayerInstance queries. */
export const activeLayerInstanceWhere: Prisma.LayerInstanceWhereInput = {
  OR: [
    { displayLayer: { deletedAt: null } },
    { searchLayer: { deletedAt: null } },
  ],
};

/**
 * LayerInstance filter shared by getLayersForMap and map list layer counts.
 * A layerswitcher tool and its layerorder tree are shared, but each map
 * keeps its own instances (`mapId`). Group rows for another map must not
 * count as active here.
 */
export function activeLayerInstancesForMapWhere(
  mapName: string
): Prisma.LayerInstanceWhereInput {
  return {
    AND: [
      activeLayerInstanceWhere,
      { map: { name: mapName, deletedAt: null } },
    ],
  };
}

/** Batch variant of {@link activeLayerInstancesForMapWhere}. */
export function activeLayerInstancesForMapsWhere(
  mapNames: string[]
): Prisma.LayerInstanceWhereInput {
  return {
    AND: [
      activeLayerInstanceWhere,
      { map: { name: { in: mapNames }, deletedAt: null } },
    ],
  };
}

export const layerInstanceIncludeAll = {
  displayLayer: true,
  searchLayer: true,
} as const;
