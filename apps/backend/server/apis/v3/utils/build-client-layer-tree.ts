import { UseType } from "@prisma/client";
import log4js from "log4js";

import prisma from "../../../common/prisma.ts";
import LayerTreeService, {
  type LayerTreeNode,
} from "../services/layer-tree.service.ts";
import {
  DEFAULT_GROUP_SETTINGS,
  DEFAULT_LAYER_SETTINGS,
  layerSettingsKey,
  placementInfobox,
  type MapGroupSettings,
  type MapLayerSettings,
} from "../services/map-layer-tree-settings.ts";
import { onlyAvailable, onlyAvailableLayers } from "./availability.ts";
import type { DisplayLayerPlacement } from "./build-legacy-layers-config.ts";

const logger = log4js.getLogger("util.build-client-layer-tree");

// The client reads the classic layerswitcher format (groups holding layer
// refs, layer definitions in layersConfig). This builds it from the map's
// layer tree (MapTreeItem → GroupItem, with the map's exceptions) and the
// map's settings for it, so the client needs no changes.

/** A layer in a group of the client's layerswitcher, or a background layer. */
export interface ClientLayerSwitcherLayerRef {
  id: string;
  index?: number;
  drawOrder: number;
  visibleAtStart: boolean;
  infobox: string;
}

/** A group of the client's layerswitcher (as in App_Data map configs). */
export interface ClientLayerSwitcherGroupNode {
  id: string;
  type: "group";
  name: string;
  index?: number;
  toggled: boolean;
  expanded: boolean;
  exclusive: boolean;
  parent: string;
  infogroupvisible: boolean;
  infogrouptitle: string;
  infogrouptext: string;
  infogroupurl: string;
  infogroupurltext: string;
  infogroupopendatalink: string;
  infogroupowner: string;
  layers: ClientLayerSwitcherLayerRef[];
  groups: ClientLayerSwitcherGroupNode[];
}

/** Parent id the client expects for groups at the top of the tree. */
const ROOT_PARENT = "-1";

/** Joins an id with its group's client id for a second placement on a map. */
const OCCURRENCE_SEPARATOR = "~";

type GroupNode = Extract<LayerTreeNode, { type: "group" }>;

export interface ClientLayerTree {
  groups: ClientLayerSwitcherGroupNode[];
  /** One per layer placement; ids match the layer refs in `groups`. */
  placements: DisplayLayerPlacement[];
  /** The client id of each of the map's background layer instances, by instance id. */
  backgroundIds: Map<string, string>;
}

const EMPTY_TREE: ClientLayerTree = {
  groups: [],
  placements: [],
  backgroundIds: new Map(),
};

/** The client's info group fields for a group. */
function infoGroupFields({ infoGroup }: Omit<MapGroupSettings, "groupId">) {
  return {
    infogroupvisible: infoGroup.visible,
    infogrouptitle: infoGroup.title,
    infogrouptext: infoGroup.text,
    infogroupurl: infoGroup.url,
    infogroupurltext: infoGroup.urlText,
    infogroupopendatalink: infoGroup.openDataLink,
    infogroupowner: infoGroup.owner,
  };
}

export async function buildClientLayerTreeForMap(
  mapName: string,
  adUser: string | undefined
): Promise<ClientLayerTree> {
  const map = await prisma.map.findFirst({
    where: { name: mapName, deletedAt: null },
    select: { name: true },
  });
  if (!map) {
    return EMPTY_TREE;
  }

  // The tree comes with the map's exceptions merged in, its settings for the
  // groups and layers in it, and its draw order.
  const { items, settings, drawOrder } =
    await LayerTreeService.getMapTree(mapName);
  const groupSettings = new Map<string, MapGroupSettings>(
    settings.groups.map((group) => [group.groupId, group])
  );
  const layerSettings = new Map<string, MapLayerSettings>(
    settings.layers.map((layer) => [
      layerSettingsKey(layer.groupId, layer.layerId),
      layer,
    ])
  );

  // The tree's layers are drawn above the background.
  const background = await prisma.layerInstance.findMany({
    where: { map: { name: mapName }, usage: UseType.BACKGROUND },
    select: { id: true, displayLayerId: true, zIndex: true },
  });

  // Layer definitions for every layer in the tree (deleted ones, and those the
  // user doesn't get now, are left out), and the groups in it the user gets
  // now.
  const layerIds = new Set<string>();
  const groupIds = new Set<string>();
  const collectIds = (nodes: LayerTreeNode[]) => {
    for (const node of nodes) {
      if (node.hidden) continue;
      if (node.type === "layer") {
        layerIds.add(node.id);
      } else {
        groupIds.add(node.id);
        collectIds(node.items);
      }
    }
  };
  collectIds(items);
  const [layersInTree, groupsInTree] = await Promise.all([
    prisma.displayLayer.findMany({
      where: {
        id: { in: [...layerIds] },
        deletedAt: null,
        service: { deletedAt: null },
      },
      include: {
        service: { include: { projection: true } },
        metadata: true,
        infoClickSettings: true,
      },
    }),
    prisma.group.findMany({
      where: { id: { in: [...groupIds] } },
      select: { id: true, options: true, visibleForGroups: true },
    }),
  ]);
  const displayLayers = new Map(
    (await onlyAvailableLayers(layersInTree, adUser)).map((layer) => [
      layer.id,
      layer,
    ])
  );
  const availableGroupIds = new Set(
    (
      await onlyAvailable(groupsInTree, adUser, (group) => `group ${group.id}`)
    ).map((group) => group.id)
  );

  // A layer or group placed more than once on the map gets its own id per
  // placement, so the client shows each as a layer of its own (as with layer
  // instances). The first placement keeps the plain id, so links work. Ids
  // are taken for the whole tree, also for what the user doesn't get, so a
  // placement has the same id for every user and at any time.
  const usedIds = new Set<string>();
  const clientId = (id: string, parentClientId: string) => {
    let candidate = usedIds.has(id)
      ? `${id}${OCCURRENCE_SEPARATOR}${parentClientId}`
      : id;
    for (let n = 2; usedIds.has(candidate); n++) {
      candidate = `${id}${OCCURRENCE_SEPARATOR}${parentClientId}${OCCURRENCE_SEPARATOR}${n}`;
    }
    usedIds.add(candidate);
    return candidate;
  };

  // Layers in tree order; their draw order is set once all are known.
  const ordered: {
    ref: ClientLayerSwitcherLayerRef;
    placement: DisplayLayerPlacement;
    layerId: string;
  }[] = [];

  // `shown` is false inside a group the user doesn't get: the group is left
  // out with everything in it, and its content only takes its ids.
  const toClientGroup = (
    node: GroupNode,
    parentClientId: string,
    index: number,
    shown: boolean
  ): ClientLayerSwitcherGroupNode | null => {
    if (node.cycle) {
      logger.warn(
        `Map "${mapName}": group "${node.id}" contains itself — left out.`
      );
      return null;
    }
    const groupClientId = clientId(node.id, parentClientId);
    const groupShown = shown && availableGroupIds.has(node.id);
    const layers: ClientLayerSwitcherLayerRef[] = [];
    const groups: ClientLayerSwitcherGroupNode[] = [];

    node.items.forEach((child, childIndex) => {
      // Hidden on this map by its exceptions.
      if (child.hidden) return;
      if (child.type === "group") {
        const group = toClientGroup(
          child,
          groupClientId,
          childIndex,
          groupShown
        );
        if (group) groups.push(group);
        return;
      }
      const id = clientId(child.id, groupClientId);
      const displayLayer = displayLayers.get(child.id);
      if (!groupShown || !displayLayer) return;
      const layer =
        layerSettings.get(layerSettingsKey(node.id, child.id)) ??
        DEFAULT_LAYER_SETTINGS;
      const ref: ClientLayerSwitcherLayerRef = {
        id,
        index: childIndex,
        drawOrder: 0,
        visibleAtStart: layer.visibleAtStart,
        infobox: placementInfobox(layer.options),
      };
      layers.push(ref);
      ordered.push({
        ref,
        placement: {
          id,
          zIndex: 0,
          visibleAtStart: ref.visibleAtStart,
          infoClickActive: true,
          displayLayer,
        },
        layerId: child.id,
      });
    });

    if (!groupShown) return null;
    const group = groupSettings.get(node.id) ?? DEFAULT_GROUP_SETTINGS;
    return {
      id: groupClientId,
      type: "group",
      name: group.name ?? node.name,
      index,
      toggled: group.toggled,
      expanded: group.expanded,
      exclusive: group.exclusive,
      parent: parentClientId,
      layers,
      groups,
      ...infoGroupFields(group),
    };
  };

  const groups: ClientLayerSwitcherGroupNode[] = [];
  items.forEach((node, index) => {
    if (node.type === "layer") {
      // The client only shows layers inside groups; admin no longer allows these.
      logger.warn(
        `Map "${mapName}": layer "${node.id}" lies outside any group — left out.`
      );
      return;
    }
    const group = toClientGroup(node, ROOT_PARENT, index, true);
    if (group) groups.push(group);
  });

  // The map's own draw order (top first, set apart from the tree), above the
  // background. A layer not in it goes on top.
  const base =
    background.length > 0
      ? Math.max(...background.map((inst) => inst.zIndex))
      : 0;
  const position = new Map(drawOrder.map((id, index) => [id, index]));
  for (const entry of ordered) {
    const at = position.get(entry.layerId) ?? -1;
    entry.ref.drawOrder = base + drawOrder.length - at;
    entry.placement.zIndex = entry.ref.drawOrder;
  }

  return {
    groups,
    placements: ordered.map(({ placement }) => placement),
    backgroundIds: backgroundClientIds(background, usedIds),
  };
}

/**
 * Client ids for a map's background layer instances. A background layer gets
 * its display layer's own id, as a layer in the tree does, since tool options
 * (LayerComparer's chosenLayers …), themes and links name layers by that id.
 * Where that id is taken (by the tree, or because the layer is a background
 * twice), the instance's own id keeps the layers apart. All of the map's
 * instances count, whoever asks, so an id is the same for every user.
 */
function backgroundClientIds(
  instances: { id: string; displayLayerId: string | null }[],
  takenIds: ReadonlySet<string>
): Map<string, string> {
  const count = new Map<string, number>();
  for (const { displayLayerId } of instances) {
    if (displayLayerId) {
      count.set(displayLayerId, (count.get(displayLayerId) ?? 0) + 1);
    }
  }
  return new Map(
    instances.map(({ id, displayLayerId }) => [
      id,
      displayLayerId &&
      count.get(displayLayerId) === 1 &&
      !takenIds.has(displayLayerId)
        ? displayLayerId
        : id,
    ])
  );
}
