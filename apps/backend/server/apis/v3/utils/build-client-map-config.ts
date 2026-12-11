import { UseType, type Prisma } from "@prisma/client";

import prisma from "../../../common/prisma.ts";
import { DEFAULT_MAP_OPTIONS } from "../../../common/defaults.ts";
import { mergeJsonObjects } from "./tool-layer-refs.ts";
import { HajkError } from "../../../common/classes.ts";
import HttpStatusCodes from "../../../common/http-status-codes.ts";
import HajkStatusCodes from "../../../common/hajk-status-codes.ts";
import { isVisibleToUser } from "./group-visibility.ts";
import {
  isLayerAvailable,
  onlyAvailable,
  onlyAvailableLayers,
  requireAvailableMap,
} from "./availability.ts";
import type {
  ClientLayerSwitcherLayerRef,
  ClientLayerTree,
} from "./build-client-layer-tree.ts";
import { activeLayerInstanceWhere } from "./layer-instance.ts";
import { LIST_OPTIONS_KEY, toClientListOptions } from "./tool-list-options.ts";

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

/**
 * Deep-merges `override` onto `base`. Plain objects merge recursively; arrays and
 * scalars replace. `undefined` values in `override` are ignored so the
 * corresponding `base` (default) value is kept.
 */
function deepMerge(
  base: Record<string, unknown>,
  override: Record<string, unknown>
): Record<string, unknown> {
  const result: Record<string, unknown> = { ...base };
  for (const [key, value] of Object.entries(override)) {
    if (value === undefined) continue;
    const baseValue = result[key];
    if (isPlainObject(baseValue) && isPlainObject(value)) {
      result[key] = deepMerge(baseValue, value);
    } else {
      result[key] = value;
    }
  }
  return result;
}

/** Parse a single number from a number or a numeric string. */
function toNumber(value: unknown): number | undefined {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : undefined;
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (trimmed === "") return undefined;
    const n = Number(trimmed);
    return Number.isFinite(n) ? n : undefined;
  }
  return undefined;
}

/**
 * Parse a numeric array from an array or a comma-separated string
 * (e.g. `"576357, 6386049"` → `[576357, 6386049]`). Returns `undefined`
 * when there is no valid numeric content.
 */
function toNumberArray(value: unknown): number[] | undefined {
  const parse = (items: unknown[]): number[] =>
    items
      .map((item) => toNumber(item))
      .filter((n): n is number => n !== undefined);

  if (Array.isArray(value)) {
    const numbers = parse(value);
    return numbers.length > 0 ? numbers : undefined;
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (trimmed === "") return undefined;
    const numbers = parse(trimmed.split(","));
    return numbers.length > 0 ? numbers : undefined;
  }
  return undefined;
}

/**
 * Admin stores booleans as the strings `"true"`/`"false"`. Returns `undefined`
 * when the value is absent, so a default can fill in via deep-merge.
 */
function toBoolOrUndefined(value: unknown): boolean | undefined {
  if (value === true || value === "true") return true;
  if (value === false || value === "false") return false;
  return undefined;
}

function toStringOrUndefined(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() !== "" ? value : undefined;
}

/** Parse a JSON array from an array or a JSON string (used for `introductionSteps`). */
function toJsonArray(value: unknown): unknown[] | undefined {
  if (Array.isArray(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : undefined;
    } catch {
      return undefined;
    }
  }
  return undefined;
}

/** A link in the side panel: shown only with both its text and href. */
function linkInDrawerOf(
  value: unknown
): { text: string; href: string; newWindow: boolean } | undefined {
  if (!isPlainObject(value)) return undefined;
  const text = toStringOrUndefined(value.text);
  const href = toStringOrUndefined(value.href);
  if (!text || !href) return undefined;
  return { text, href, newWindow: toBoolOrUndefined(value.newWindow) === true };
}

/**
 * Stored map `options` use the keys of the client's map config, see
 * `App_Data/map_1.json`. Values may be typed, as in that file, or text, as Admin
 * saves them, so this parses them to the types `mapFactory.js` expects.
 */
function translateMapOptionsToClient(
  options: Prisma.JsonObject,
  context: { name: string; locked: boolean; projectionCode?: string }
): Record<string, unknown> {
  const colors = isPlainObject(options.colors) ? options.colors : {};
  const logoLight =
    toStringOrUndefined(options.logoLight) ?? toStringOrUndefined(options.logo);

  return {
    target: "map",
    name: context.name,
    locked: context.locked,
    title: toStringOrUndefined(options.title),
    ...(context.projectionCode ? { projection: context.projectionCode } : {}),

    // View geometry
    center: toNumberArray(options.center),
    origin: toNumberArray(options.origin),
    extent: toNumberArray(options.extent),
    resolutions: toNumberArray(options.resolutions),
    extraPrintResolutions: toNumberArray(options.extraPrintResolutions),
    zoom: toNumber(options.zoom),
    measurementMethod:
      options.measurementMethod === "sphere" ? "sphere" : "planar",
    // Measure a clicked feature's full geometry, fetched by WFS.
    measurementWfs: toBoolOrUndefined(options.measurementWfs),
    measurementWfsDeriveUrl: toBoolOrUndefined(options.measurementWfsDeriveUrl),
    minZoom: toNumber(options.minZoom),
    maxZoom: toNumber(options.maxZoom),
    constrainOnlyCenter: toBoolOrUndefined(options.constrainOnlyCenter),
    constrainResolution: toBoolOrUndefined(options.constrainResolution),
    constrainResolutionMobile: toBoolOrUndefined(
      options.constrainResolutionMobile
    ),

    // Appearance
    colors: {
      primaryColor: toStringOrUndefined(colors.primaryColor),
      secondaryColor: toStringOrUndefined(colors.secondaryColor),
      preferredColorScheme: toStringOrUndefined(colors.preferredColorScheme),
    },
    // As stored: Client falls back to it when logoLight is unset.
    logo: toStringOrUndefined(options.logo) ?? logoLight,
    logoLight,
    logoDark: toStringOrUndefined(options.logoDark),
    geoserverLegendOptions: toStringOrUndefined(options.geoserverLegendOptions),
    crossOrigin: toStringOrUndefined(options.crossOrigin),

    // Controls
    mapselector: toBoolOrUndefined(options.mapselector),
    mapSelectorStyle:
      options.mapSelectorStyle === "dropdown" ? "dropdown" : "button",
    mapcleaner: toBoolOrUndefined(options.mapcleaner),
    mapresetter: toBoolOrUndefined(options.mapresetter),
    showThemeToggler: toBoolOrUndefined(options.showThemeToggler),
    showUserAvatar: toBoolOrUndefined(options.showUserAvatar),
    showRecentlyUsedPlugins: toBoolOrUndefined(options.showRecentlyUsedPlugins),
    enableDownloadLink: toBoolOrUndefined(options.enableDownloadLink),
    enableAppStateInHash: toBoolOrUndefined(options.enableAppStateInHash),
    replaceAppStateInHash: toBoolOrUndefined(options.replaceAppStateInHash),
    confirmOnWindowClose: toBoolOrUndefined(options.confirmOnWindowClose),

    // Side panel / drawer
    drawerStatic: toBoolOrUndefined(options.drawerStatic),
    drawerVisible: toBoolOrUndefined(options.drawerVisible),
    drawerVisibleMobile: toBoolOrUndefined(options.drawerVisibleMobile),
    drawerPermanent: toBoolOrUndefined(options.drawerPermanent),
    activeDrawerOnStart: toStringOrUndefined(options.activeDrawerOnStart),
    drawerTitle: toStringOrUndefined(options.drawerTitle),
    drawerButtonTitle: toStringOrUndefined(options.drawerButtonTitle),
    drawerButtonIcon: toStringOrUndefined(options.drawerButtonIcon),
    linkInDrawer: linkInDrawerOf(options.linkInDrawer),

    // Interactions
    altShiftDragRotate: toBoolOrUndefined(options.altShiftDragRotate),
    onFocusOnly: toBoolOrUndefined(options.onFocusOnly),
    doubleClickZoom: toBoolOrUndefined(options.doubleClickZoom),
    keyboard: toBoolOrUndefined(options.keyboard),
    mouseWheelZoom: toBoolOrUndefined(options.mouseWheelZoom),
    shiftDragZoom: toBoolOrUndefined(options.shiftDragZoom),
    dragPan: toBoolOrUndefined(options.dragPan),
    pinchRotate: toBoolOrUndefined(options.pinchRotate),
    pinchZoom: toBoolOrUndefined(options.pinchZoom),
    zoomDelta: toNumber(options.zoomDelta),
    zoomDuration: toNumber(options.zoomDuration),

    // Cookies
    showCookieNotice: toBoolOrUndefined(options.showCookieNotice),
    showCookieNoticeButton: toBoolOrUndefined(options.showCookieNoticeButton),
    cookieUse3dPart: toBoolOrUndefined(options.cookieUse3dPart),
    defaultCookieNoticeMessage: toStringOrUndefined(
      options.defaultCookieNoticeMessage
    ),
    defaultCookieNoticeUrl: toStringOrUndefined(options.defaultCookieNoticeUrl),

    // Introduction guide
    introductionEnabled: toBoolOrUndefined(options.introductionEnabled),
    introductionShowControlButton: toBoolOrUndefined(
      options.introductionShowControlButton
    ),
    introductionSteps: toJsonArray(options.introductionSteps),
  };
}

/**
 * The map's active documenthandler tool, as the client sees it: the tool's id and
 * its options with the map's own overrides merged on top (the same merge
 * buildClientToolsForMap does). Throws a 404 HajkError when the map is missing
 * or hidden from its users, when it has no documenthandler, or when the
 * tool's visibleForGroups hides it from `adUser`.
 */
export async function resolveClientDocumentHandler(
  mapName: string,
  adUser: string | undefined
): Promise<{ toolInstanceId: number; options: Prisma.JsonObject }> {
  await requireAvailableMap(mapName, adUser);
  const entry = await prisma.toolsOnMaps.findFirst({
    where: {
      mapName,
      active: true,
      map: { deletedAt: null },
      tool: { type: "documenthandler", deletedAt: null },
    },
    include: { tool: true },
  });

  const notFound = () =>
    new HajkError(
      HttpStatusCodes.NOT_FOUND,
      `No documenthandler tool on map '${mapName}'.`,
      HajkStatusCodes.UNKNOWN_DOCUMENT_HANDLER
    );

  if (!entry) throw notFound();

  const options = mergeJsonObjects(entry.tool.options, entry.options);
  if (
    !(await isVisibleToUser(
      entry.tool.visibleForGroups,
      adUser,
      "tool documenthandler"
    ))
  ) {
    throw notFound();
  }

  return { toolInstanceId: entry.tool.id, options };
}

/**
 * Whether the map has an active tool of `toolType` that `adUser` may use by
 * its visibleForGroups. Throws a 404 HajkError (via requireAvailableMap) when
 * the map is missing or hidden from the user.
 */
export async function mapHasClientTool(
  mapName: string,
  adUser: string | undefined,
  toolType: string
): Promise<boolean> {
  await requireAvailableMap(mapName, adUser);
  const entries = await prisma.toolsOnMaps.findMany({
    where: {
      mapName,
      active: true,
      map: { deletedAt: null },
      tool: { type: toolType, deletedAt: null },
    },
    select: { tool: { select: { visibleForGroups: true } } },
  });
  for (const entry of entries) {
    if (
      await isVisibleToUser(
        entry.tool.visibleForGroups,
        adUser,
        `tool ${toolType}`
      )
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Throws a 404 HajkError unless `toolInstanceId` is a documenthandler tool,
 * not deleted, that `adUser` may use by its visibleForGroups, active on at
 * least one map `adUser` gets. Guards the tool's own document routes as
 * resolveClientDocumentHandler guards the map's.
 */
export async function requireClientDocumentHandler(
  toolInstanceId: number,
  adUser: string | undefined
): Promise<void> {
  const tool = Number.isInteger(toolInstanceId)
    ? await prisma.toolInstance.findFirst({
        where: { id: toolInstanceId, type: "documenthandler", deletedAt: null },
        select: { visibleForGroups: true },
      })
    : null;
  const notFound = new HajkError(
    HttpStatusCodes.NOT_FOUND,
    `No documenthandler tool '${toolInstanceId}'.`,
    HajkStatusCodes.UNKNOWN_DOCUMENT_HANDLER
  );
  if (
    tool === null ||
    !(await isVisibleToUser(
      tool.visibleForGroups,
      adUser,
      "tool documenthandler"
    ))
  ) {
    throw notFound;
  }
  const placements = await prisma.toolsOnMaps.findMany({
    where: { toolId: toolInstanceId, active: true, map: { deletedAt: null } },
    select: {
      map: { select: { name: true, options: true, visibleForGroups: true } },
    },
  });
  const maps = await onlyAvailable(
    placements.map((placement) => placement.map),
    adUser,
    (map) => `map ${map.name}`
  );
  if (maps.length === 0) throw notFound;
}

export async function buildClientProjectionsForMap(mapName: string) {
  const map = await prisma.map.findFirst({
    where: { name: mapName, deletedAt: null },
    include: { projections: true },
  });

  if (!map) {
    return [];
  }

  return map.projections.map((projection) => ({
    code: projection.code,
    definition: projection.definition,
    extent: projection.extent.map((value) => Number(value)),
    units: projection.units,
  }));
}

export async function buildClientMapForMap(mapName: string) {
  const map = await prisma.map.findFirst({
    where: { name: mapName, deletedAt: null },
    include: { projection: true },
  });

  if (!map) {
    return null;
  }

  const options =
    map.options &&
    typeof map.options === "object" &&
    !Array.isArray(map.options)
      ? (map.options as Prisma.JsonObject)
      : {};

  const projectionCode =
    map.projection?.code ??
    (typeof options.projection === "string" ? options.projection : undefined);

  const translated = translateMapOptionsToClient(options, {
    name: map.name,
    locked: map.locked,
    projectionCode,
  });

  // Deep-merge defaults first, DB/translated values on top, so the client always
  // receives a complete map config even when stored `options` is sparse.
  return deepMerge(DEFAULT_MAP_OPTIONS, translated);
}

/**
 * The map's background layers for the layerswitcher, those the user gets now;
 * ids are the client ids from `backgroundIds` (see the layer tree).
 */
async function buildClientBaselayersForMap(
  mapName: string,
  adUser: string | undefined,
  backgroundIds: ReadonlyMap<string, string>
): Promise<ClientLayerSwitcherLayerRef[]> {
  const availability = {
    select: {
      id: true,
      options: true,
      visibleForGroups: true,
      service: { select: { options: true } },
    },
  } as const;
  const instances = await prisma.layerInstance.findMany({
    where: {
      AND: [
        { map: { name: mapName, deletedAt: null } },
        { usage: UseType.BACKGROUND },
        activeLayerInstanceWhere,
      ],
    },
    include: { displayLayer: availability },
    orderBy: { zIndex: "asc" },
  });
  const available: typeof instances = [];
  for (const instance of instances) {
    const layer = instance.displayLayer;
    if (layer !== null && (await isLayerAvailable(layer, adUser))) {
      available.push(instance);
    }
  }
  return available.map((instance) => ({
    id: backgroundIds.get(instance.id) ?? instance.id,
    drawOrder: instance.zIndex,
    visibleAtStart: instance.visibleAtStart,
    infobox:
      isPlainObject(instance.options) &&
      typeof instance.options.infobox === "string"
        ? instance.options.infobox
        : "",
  }));
}

/** The ids of the editing layers the user gets now. */
async function availableEditingLayerIds(
  adUser: string | undefined
): Promise<Set<string>> {
  const layers = await prisma.editingLayer.findMany({
    where: { deletedAt: null, service: { deletedAt: null } },
    select: {
      id: true,
      options: true,
      visibleForGroups: true,
      service: { select: { options: true } },
    },
  });
  return new Set(
    (await onlyAvailableLayers(layers, adUser)).map((layer) => layer.id)
  );
}

/**
 * The tool's options with only the activeServices (editing layers) its users
 * can have now, since the client fetches each of them. An entry is a layer's
 * id or an object with it as `id`.
 */
function withAvailableActiveServices(
  options: Prisma.JsonObject,
  editingLayerIds: ReadonlySet<string>
): Prisma.JsonObject {
  const { activeServices } = options;
  if (!Array.isArray(activeServices)) return options;
  return {
    ...options,
    activeServices: activeServices.filter((service) =>
      editingLayerIds.has(String(isPlainObject(service) ? service.id : service))
    ),
  };
}

/**
 * @param layerTree the map's layer tree in the client's layerswitcher format,
 * in place of the groups stored in the layerswitcher tool's options.
 * @param adUser the AD account the client's request runs as, if any.
 */
export async function buildClientToolsForMap(
  mapName: string,
  layerTree: ClientLayerTree,
  adUser: string | undefined
) {
  const groups = layerTree.groups;
  const [toolsOnMap, baselayers, themes, editingLayerIds] = await Promise.all([
    prisma.toolsOnMaps.findMany({
      where: {
        mapName,
        active: true,
        map: { deletedAt: null },
        tool: { deletedAt: null },
      },
      include: { tool: true },
      orderBy: { index: "asc" },
    }),
    buildClientBaselayersForMap(mapName, adUser, layerTree.backgroundIds),
    prisma.theme.findMany({
      where: { mapName, deletedAt: null },
      orderBy: { title: "asc" },
    }),
    availableEditingLayerIds(adUser),
  ]);

  const quickAccessPresets = themes.map((theme) => {
    const payload =
      theme.data && typeof theme.data === "object" && !Array.isArray(theme.data)
        ? (theme.data as Record<string, unknown>)
        : {};
    const layers = Array.isArray(payload.layers) ? payload.layers : [];
    const metadata =
      payload.metadata &&
      typeof payload.metadata === "object" &&
      !Array.isArray(payload.metadata)
        ? payload.metadata
        : {};

    return {
      id: String(theme.id),
      title: theme.title,
      author: theme.owner ?? "",
      description: theme.description ?? "",
      keywords: theme.keywords,
      layers,
      metadata,
    };
  });

  // Tools the user doesn't get by their AD groups are left out.
  const visibleTools: typeof toolsOnMap = [];
  for (const entry of toolsOnMap) {
    if (
      await isVisibleToUser(
        entry.tool.visibleForGroups,
        adUser,
        `tool ${entry.tool.type}`
      )
    ) {
      visibleTools.push(entry);
    }
  }

  const tools: { type: string; index: number; options: unknown }[] =
    visibleTools.map((entry) => {
      const options = withAvailableActiveServices(
        mergeJsonObjects(entry.tool.options, entry.options),
        editingLayerIds
      );

      if (entry.tool.type === "layerswitcher") {
        return {
          type: entry.tool.type,
          index: entry.index,
          options: {
            ...options,
            groups,
            baselayers,
            ...(quickAccessPresets.length > 0 ? { quickAccessPresets } : {}),
          },
        };
      }

      if (entry.tool.type === "documenthandler") {
        return {
          type: entry.tool.type,
          index: entry.index,
          options: {
            ...options,
            // Expose the tool's own id so the client plugin can load documents
            // directly from /api/v3/tools/:documentHandlerId/documenthandler/load/...
            // without relying on the active map name.
            documentHandlerId: entry.tool.id,
          },
        };
      }

      // InfoDialog …: the client reads these options as a list.
      const listKey = LIST_OPTIONS_KEY[entry.tool.type];
      if (listKey !== undefined) {
        return {
          type: entry.tool.type,
          index: entry.index,
          options: toClientListOptions(options, listKey),
        };
      }

      // The client reads the search tool's layers as a list.
      if (entry.tool.type === "search" && !Array.isArray(options.layers)) {
        return {
          type: entry.tool.type,
          index: entry.index,
          options: { ...options, layers: [] },
        };
      }

      return {
        type: entry.tool.type,
        index: entry.index,
        options,
      };
    });

  // A map without a layerswitcher still shows its layers.
  // The client loads layers through the layerswitcher, which can run hidden
  // (no button) with target "hidden".
  if (!tools.some((tool) => tool.type === "layerswitcher")) {
    tools.push({
      type: "layerswitcher",
      index: tools.length,
      options: { target: "hidden", groups, baselayers },
    });
  }

  return tools;
}
