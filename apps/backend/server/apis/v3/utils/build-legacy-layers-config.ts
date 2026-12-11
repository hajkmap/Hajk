import log4js from "log4js";
import { UseType, type Prisma } from "@prisma/client";

import prisma from "../../../common/prisma.ts";
import { isLayerAvailable, onlyAvailableLayers } from "./availability.ts";
import {
  toClientLayerBucket,
  toClientServiceFields,
  type ClientLayerBucket,
} from "./to-client-format.ts";
import type { ClientLayerTree } from "./build-client-layer-tree.ts";
import type { ToolLayerIds } from "./tool-layer-refs.ts";

const logger = log4js.getLogger("util.build-legacy-layers-config");

/**
 * Layers document shape Hajk Client v4 consumes before `normalizeLayers()`
 * merges buckets into `layersConfig` arrays.
 *
 * @see apps/backend/App_Data/layers.json
 */
export interface HajkLegacyLayersConfigDocument {
  wmslayers: Record<string, unknown>[];
  wmtslayers: Record<string, unknown>[];
  wfslayers: Record<string, unknown>[];
  wfstlayers: Record<string, unknown>[];
  vectorlayers: Record<string, unknown>[];
  arcgislayers: Record<string, unknown>[];
}

const emptyBuckets = (): HajkLegacyLayersConfigDocument => ({
  wmslayers: [],
  wmtslayers: [],
  wfslayers: [],
  wfstlayers: [],
  vectorlayers: [],
  arcgislayers: [],
});

function getOptionsRecord(options: Prisma.JsonValue): Record<string, unknown> {
  if (
    options !== null &&
    typeof options === "object" &&
    !Array.isArray(options)
  ) {
    return options as Record<string, unknown>;
  }
  return {};
}

/**
 * A list of field names as the client reads it: comma-separated without
 * spaces. The client splits on "," and doesn't trim, so "a, b" would name a
 * field " b". The seed and the admin may store "a, b".
 */
function clientFieldList(value: unknown): string {
  const items =
    typeof value === "string"
      ? value.split(",")
      : Array.isArray(value)
        ? value.filter((item) => typeof item === "string")
        : [];
  return items
    .map((item: string) => item.trim())
    .filter((item: string) => item.length > 0)
    .join(",");
}

/** clientFieldList for a string; anything else as it is. */
function clientFieldListIfText(value: unknown): unknown {
  return typeof value === "string" ? clientFieldList(value) : value;
}

/** A single layers.json string. Numbers are kept so a stored `0` or `3` is not dropped. */
function clientScalar(value: unknown, fallback = ""): string {
  if (typeof value === "string") return value.length > 0 ? value : fallback;
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return fallback;
}

/** WFST edit-tool fields stored on `layer.options` (legacy `wfstlayers` shape). */
function getWfstEditingFields(
  optionsRec: Record<string, unknown>
): Record<string, unknown> {
  return {
    uri: typeof optionsRec.uri === "string" ? optionsRec.uri : "",
    idField: typeof optionsRec.idField === "string" ? optionsRec.idField : "",
    forceZ: optionsRec.forceZ === true,
    editPoint: optionsRec.editPoint === true,
    editLine: optionsRec.editLine === true,
    editPolygon: optionsRec.editPolygon === true,
    allowMultiGeom: optionsRec.allowMultiGeometries === true,
    editableFields: Array.isArray(optionsRec.editableFields)
      ? optionsRec.editableFields
      : [],
    nonEditableFields: Array.isArray(optionsRec.nonEditableFields)
      ? optionsRec.nonEditableFields
      : [],
  };
}

function searchOutputToClient(fmt: string | undefined | null): string {
  switch (fmt) {
    case "application/json":
    case "application/vnd.geo+json":
    case "GML2":
    case "GML3":
    case "GML32":
      return fmt;
    default:
      return "GML3";
  }
}

/** InfoClickSettings.options (shared names) or an older layersInfo row, as the client reads it. */
function toClientLayerInfoRow(
  row: Record<string, unknown>,
  layerId: string
): Record<string, unknown> {
  const text = (value: unknown) => (typeof value === "string" ? value : "");
  const infobox = text(row.definition) || text(row.infobox);
  const queryable = row.active === true || row.queryable === true;
  return {
    id: text(row.id) || layerId,
    caption: text(row.caption),
    legend: text(row.legend),
    legendIcon: text(row.legendIcon),
    infobox,
    style: text(row.style),
    queryable,
    infoclickIcon: text(row.icon) || text(row.infoclickIcon),
    searchDisplayName: clientFieldList(
      text(row.displayFields) || text(row.searchDisplayName)
    ),
    secondaryLabelFields: clientFieldList(row.secondaryLabelFields),
    searchShortDisplayName: clientFieldList(
      text(row.shortDisplayFields) || text(row.searchShortDisplayName)
    ),
    searchUrl: row.searchUrl,
    searchPropertyName: clientFieldListIfText(row.searchPropertyName),
    searchOutputFormat: row.searchOutputFormat,
    searchGeometryField: row.searchGeometryField,
    hasLabelStyle: row.hasLabelStyle === true ? true : undefined,
    labelStyle: text(row.labelStyle) || undefined,
    format: typeof row.format === "string" ? row.format : undefined,
    sortProperty: row.sortProperty,
    sortMethod: row.sortMethod,
    sortDescending: row.sortDescending,
  };
}

function layersInfoForClient(
  infoClickLayers: unknown,
  selectedLayers: string[],
  options: Prisma.JsonValue
): Record<string, unknown>[] {
  if (Array.isArray(infoClickLayers) && infoClickLayers.length > 0) {
    const byId = new Map<string, Record<string, unknown>>();
    for (const row of infoClickLayers) {
      if (row !== null && typeof row === "object" && !Array.isArray(row)) {
        const record = row as Record<string, unknown>;
        const id = typeof record.id === "string" ? record.id : "";
        if (id) byId.set(id, record);
      }
    }
    const ids = selectedLayers.length > 0 ? selectedLayers : [...byId.keys()];
    return ids.map((layerId) =>
      toClientLayerInfoRow(byId.get(layerId) ?? {}, layerId)
    );
  }
  return buildLayersInfoArray(selectedLayers, options);
}

function buildLayersInfoArray(
  selectedLayers: string[],
  options: Prisma.JsonValue
): Record<string, unknown>[] {
  const opts = getOptionsRecord(options);
  const raw = opts.layersInfo;
  if (Array.isArray(raw)) {
    return raw as Record<string, unknown>[];
  }

  const rec =
    raw !== null && typeof raw === "object" && !Array.isArray(raw)
      ? (raw as Record<string, Record<string, unknown>>)
      : {};

  return selectedLayers.map((layerId) => {
    const row = rec[layerId] ?? {};
    const infobox =
      typeof row.definition === "string"
        ? row.definition
        : typeof row.infobox === "string"
          ? row.infobox
          : "";
    return {
      id: layerId,
      caption: typeof row.caption === "string" ? row.caption : "",
      legend: typeof row.legend === "string" ? row.legend : "",
      legendIcon: typeof row.legendIcon === "string" ? row.legendIcon : "",
      infobox,
      style: typeof row.style === "string" ? row.style : "",
      queryable: typeof row.queryable === "boolean" ? row.queryable : false,
      infoclickIcon:
        typeof row.infoclickIcon === "string" ? row.infoclickIcon : "",
      searchDisplayName: clientFieldListIfText(row.searchDisplayName),
      secondaryLabelFields: clientFieldListIfText(row.secondaryLabelFields),
      searchShortDisplayName: clientFieldListIfText(row.searchShortDisplayName),
      searchUrl: row.searchUrl,
      searchPropertyName: clientFieldListIfText(row.searchPropertyName),
      searchOutputFormat: row.searchOutputFormat,
      searchGeometryField: row.searchGeometryField,
      hasLabelStyle: row.hasLabelStyle === true ? true : undefined,
      labelStyle:
        typeof row.labelStyle === "string" && row.labelStyle !== ""
          ? row.labelStyle
          : undefined,
      format: typeof row.format === "string" ? row.format : undefined,
      sortProperty: row.sortProperty,
      sortMethod: row.sortMethod,
      sortDescending: row.sortDescending,
    };
  });
}

/** WMTS request settings stored under `layer.options.wmts`. */
function getWmtsOptions(
  options: Prisma.JsonValue
): Record<string, unknown> | null {
  const opts = getOptionsRecord(options);
  const wmts = opts.wmts;
  if (wmts === null || typeof wmts !== "object" || Array.isArray(wmts)) {
    return null;
  }
  return wmts as Record<string, unknown>;
}

function wmtsText(value: unknown, fallback = ""): string {
  return typeof value === "string" && value.length > 0 ? value : fallback;
}

const ROTATE_DIRECTIONS = new Set(["n", "e", "s", "w"]);

function rotateDirection(value: unknown): string {
  return typeof value === "string" && ROTATE_DIRECTIONS.has(value)
    ? value
    : "n";
}

function openDataLink(url: string | null | undefined): string {
  return typeof url === "string" ? url : "";
}

function wmtsRecord(value: unknown): Record<string, unknown> | undefined {
  if (value !== null && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return undefined;
}

function wmtsOrigins(wmts: Record<string, unknown> | null): unknown[] {
  if (!wmts) return [];
  if (Array.isArray(wmts.origins)) return wmts.origins;
  if (Array.isArray(wmts.origin)) return [wmts.origin];
  return [];
}

type SearchLayerWithRelations = Prisma.SearchLayerGetPayload<{
  include: {
    service: { include: { projection: true } };
    metadata: true;
    infoClickSettings: true;
  };
}>;

type EditingLayerWithRelations = Prisma.EditingLayerGetPayload<{
  include: { service: { include: { projection: true } } };
}>;

const mapPlacementFilter = (
  mapName: string
): Prisma.LayerInstanceWhereInput => ({
  // Instances are per map, even when several maps share a layerswitcher group.
  map: { name: mapName, deletedAt: null },
});

function appendSearchLayerToWfs(
  out: HajkLegacyLayersConfigDocument,
  searchLayer: SearchLayerWithRelations
) {
  const service = searchLayer.service;
  const svc = toClientServiceFields({
    url: service.url,
    type: service.type,
    serverType: service.serverType,
    version: service.version,
    projection: service.projection
      ? { code: service.projection.code }
      : undefined,
    workspace: service.workspace ?? undefined,
    getMapUrl: service.getMapUrl ?? undefined,
  });
  const selected = searchLayer.selectedLayers ?? [];
  const metadata = searchLayer.metadata;
  const infClick = searchLayer.infoClickSettings;
  const commaFields = (value: string | null | undefined): string[] =>
    typeof value === "string"
      ? value
          .split(",")
          .map((field) => field.trim())
          .filter((field) => field.length > 0)
      : [];

  out.wfslayers.push({
    // The layer's own id, which tool options (the search tool's layers) name.
    id: searchLayer.id,
    caption: searchLayer.name,
    url: svc.url,
    layers: selected,
    searchFields: searchLayer.searchFields
      .map((field) => field.trim())
      .filter((field) => field.length > 0),
    infobox: infClick?.definition || "",
    aliasDict: searchLayer.aliasDict ?? "",
    displayFields: commaFields(infClick?.displayFields),
    geometryField: searchLayer.geometryField ?? "geom",
    outputFormat: searchOutputToClient(searchLayer.outputFormat),
    infoVisible: false,
    infoTitle: metadata?.title ?? null,
    infoText: metadata?.description ?? null,
    infoUrl: metadata?.url ?? null,
    infoUrlText: metadata?.urlTitle ?? null,
    infoOwner: metadata?.owner ?? null,
    zIndex: searchLayer.zIndex !== 0 ? searchLayer.zIndex : null,
    secondaryLabelFields: commaFields(infClick?.secondaryLabelFields),
    shortDisplayFields: commaFields(infClick?.shortDisplayFields),
    serverType: svc.serverType,
    projection: svc.projection ?? "",
    version: svc.version ?? "1.1.0",
    layer: selected[0] ?? "",
    dataFormat: searchOutputToClient(searchLayer.outputFormat),
  });
}

function appendEditingLayerToWfst(
  out: HajkLegacyLayersConfigDocument,
  editingLayer: EditingLayerWithRelations
) {
  out.wfstlayers.push(toClientWfstLayer(editingLayer));
}

/**
 * An editing layer as the client's `wfstlayers` have it. The id is the
 * layer's own, which tool options (activeServices, serviceId) and the ogc
 * endpoints name.
 */
export function toClientWfstLayer(
  editingLayer: EditingLayerWithRelations
): Record<string, unknown> {
  const service = editingLayer.service;
  const svc = toClientServiceFields({
    url: service.url,
    type: service.type,
    serverType: service.serverType,
    version: service.version,
    projection: service.projection
      ? { code: service.projection.code }
      : undefined,
    workspace: service.workspace ?? undefined,
    getMapUrl: service.getMapUrl ?? undefined,
  });
  const selected = editingLayer.selectedLayers ?? [];
  const optionsRec = getOptionsRecord(editingLayer.options);

  return {
    id: editingLayer.id,
    caption: editingLayer.name,
    url: svc.url,
    serverType: svc.serverType,
    projection: svc.projection ?? "",
    version: svc.version ?? "1.1.0",
    layers: selected,
    layer: selected[0] ?? "",
    geometryField: editingLayer.geometryField ?? "geom",
    zIndex: null,
    ...getWfstEditingFields(optionsRec),
  };
}

type DisplayLayerWithRelations = Prisma.DisplayLayerGetPayload<{
  include: {
    service: { include: { projection: true } };
    metadata: true;
    infoClickSettings: true;
  };
}>;

/**
 * Where a display layer is placed: a background layer instance, or a layer in
 * the map's layer tree. `id` is the layer's id in the client.
 */
export interface DisplayLayerPlacement {
  id: string;
  zIndex: number;
  visibleAtStart: boolean;
  infoClickActive?: boolean;
  displayLayer: DisplayLayerWithRelations | null;
}

/**
 * The map's layers in the client's buckets, and its legacy layer ids: for each
 * display layer the client gets that has a legacyId (its id in a v2
 * layers.json), that id and the layer's id in the client. Links, bookmarks and
 * documents made before v3 name layers by it; the client translates it. A
 * layer placed more than once keeps its first placement.
 *
 * @param layerTree the map's layer tree: its layers, one per placement, and
 * the client ids of its background layers.
 * @param toolLayerIds the search and editing layers the map's tools name (see
 * layerIdsNamedByTools). The map gets these, and no others.
 * @param adUser the AD account the client's request runs as, if any.
 */
export async function buildLegacyLayersConfigForMap(
  mapName: string,
  layerTree: Pick<ClientLayerTree, "placements" | "backgroundIds">,
  toolLayerIds: ToolLayerIds,
  adUser: string | undefined
): Promise<{
  layersConfig: HajkLegacyLayersConfigDocument;
  legacyLayerIds: Record<string, string>;
}> {
  const { placements: treePlacements, backgroundIds } = layerTree;
  const [backgroundInstances, searchLayers, editingLayers] = await Promise.all([
    prisma.layerInstance.findMany({
      where: {
        AND: [
          mapPlacementFilter(mapName),
          { usage: UseType.BACKGROUND },
          { displayLayer: { deletedAt: null, service: { deletedAt: null } } },
        ],
      },
      orderBy: { zIndex: "asc" },
      include: {
        displayLayer: {
          include: {
            service: { include: { projection: true } },
            metadata: true,
            infoClickSettings: true,
          },
        },
      },
    }),
    prisma.searchLayer.findMany({
      where: {
        id: { in: toolLayerIds.search },
        deletedAt: null,
        service: { deletedAt: null },
      },
      include: {
        service: { include: { projection: true } },
        metadata: true,
        infoClickSettings: true,
      },
    }),
    prisma.editingLayer.findMany({
      where: {
        id: { in: toolLayerIds.editing },
        deletedAt: null,
        service: { deletedAt: null },
      },
      include: { service: { include: { projection: true } } },
    }),
  ]);

  const out = emptyBuckets();
  const displayPlacements: DisplayLayerPlacement[] = [];

  // Layers the user doesn't get now are left out, as deleted ones are.
  for (const inst of backgroundInstances) {
    if (
      inst.displayLayer &&
      (await isLayerAvailable(inst.displayLayer, adUser))
    ) {
      displayPlacements.push({
        ...inst,
        id: backgroundIds.get(inst.id) ?? inst.id,
      });
    }
  }
  displayPlacements.push(...treePlacements);

  for (const placement of displayPlacements) {
    appendDisplayLayer(out, placement);
  }

  // In the order the tools name them.
  const byId = <T extends { id: string }>(layers: T[], ids: string[]) =>
    ids.flatMap((id) => layers.filter((layer) => layer.id === id));

  for (const searchLayer of await onlyAvailableLayers(
    byId(searchLayers, toolLayerIds.search),
    adUser
  )) {
    appendSearchLayerToWfs(out, searchLayer);
  }

  for (const editingLayer of await onlyAvailableLayers(
    byId(editingLayers, toolLayerIds.editing),
    adUser
  )) {
    appendEditingLayerToWfst(out, editingLayer);
  }

  return {
    layersConfig: out,
    legacyLayerIds: legacyLayerIdsOf(displayPlacements, out),
  };
}

/** See buildLegacyLayersConfigForMap: only layers the client got count. */
function legacyLayerIdsOf(
  placements: DisplayLayerPlacement[],
  out: HajkLegacyLayersConfigDocument
): Record<string, string> {
  const sent = new Set(
    Object.values(out).flatMap((layers: { id: string }[]) =>
      layers.map((layer) => layer.id)
    )
  );
  const legacyLayerIds: Record<string, string> = {};
  for (const placement of placements) {
    const legacyId = placement.displayLayer?.legacyId;
    if (legacyId && sent.has(placement.id) && !(legacyId in legacyLayerIds)) {
      legacyLayerIds[legacyId] = placement.id;
    }
  }
  return legacyLayerIds;
}

/** Adds one display layer, from wherever it is placed, to the client buckets. */
function appendDisplayLayer(
  out: HajkLegacyLayersConfigDocument,
  inst: DisplayLayerPlacement
) {
  const layer = inst.displayLayer;
  if (!layer) {
    return;
  }

  const service = layer.service;
  const svc = toClientServiceFields({
    url: service.url,
    type: service.type,
    serverType: service.serverType,
    version: service.version,
    projection: service.projection
      ? { code: service.projection.code }
      : undefined,
    workspace: service.workspace ?? undefined,
    getMapUrl: service.getMapUrl ?? undefined,
  });

  const bucket = toClientLayerBucket(service.type);
  if (!bucket) {
    logger.warn(
      `Layer instance "${inst.id}": unknown service.type "${String(service.type)}" — skipped.`
    );
    return;
  }

  const selected = layer.selectedLayers ?? [];
  if (selected.length === 0 && bucket !== "arcgislayers") {
    logger.warn(
      `Layer instance "${inst.id}" (layer "${layer.name}") has empty selectedLayers — skipped.`
    );
    return;
  }

  const metadata = layer.metadata;
  const infClick = layer.infoClickSettings;

  const optionsRec = getOptionsRecord(layer.options);
  const wmtsExtras =
    bucket === "wmtslayers" ? getWmtsOptions(layer.options) : null;

  const baseId = inst.id;

  /** Common Hajk attribution / infobox footer fields */
  const commonInfo = () => ({
    infoVisible:
      layer.showMetadata === true ||
      ((metadata?.url?.length ?? 0) > 0 &&
        metadata?.title != null &&
        metadata.title !== ""),
    infoTitle: metadata?.title ?? "",
    infoText: metadata?.description ?? "",
    infoUrl: metadata?.url ?? "",
    infoUrlText: metadata?.urlTitle ?? "",
    infoOwner: metadata?.owner ?? "",
    infoOpenDataLink: openDataLink(metadata?.urlOpenData),
    attribution: metadata?.attribution ?? "",
    hideExpandArrow: layer.hideExpandArrow,
    timeSliderStart: layer.timeSliderStart ?? "",
    timeSliderEnd: layer.timeSliderEnd ?? "",
    drawOrder: inst.zIndex,
  });

  if (bucket === "wmslayers") {
    out.wmslayers.push({
      id: baseId,
      caption: layer.name,
      url: svc.url,
      customGetMapUrl: svc.customGetMapUrl ?? "",
      owner: metadata?.owner ?? "",
      date: layer.lastSavedDate ? String(layer.lastSavedDate.getTime()) : "",
      content: "",
      // The layer's own legend; without one, Client asks the WMS for it.
      legend: layer.legendUrl ?? "",
      legendIcon: layer.legendIconUrl ?? "",
      projection: svc.projection ?? "",
      workspace: svc.workspace ?? "",
      layers: selected,
      layersInfo: layersInfoForClient(
        infClick?.options,
        selected,
        layer.options
      ),
      searchFields: null,
      displayFields: null,
      visibleAtStart: inst.visibleAtStart,
      tiled: layer.tiled,
      opacity: layer.opacity,
      singleTile: layer.singleTile,
      hidpi: layer.hidpi,
      useCustomDpiList:
        typeof optionsRec.useCustomDpiList === "boolean"
          ? optionsRec.useCustomDpiList
          : false,
      customDpiList: Array.isArray(optionsRec.customDpiList)
        ? optionsRec.customDpiList
        : [],
      imageFormat: layer.imageFormat,
      serverType: svc.serverType ?? "geoserver",
      version: svc.version ?? "1.1.1",
      infoFormat:
        typeof infClick?.format === "string"
          ? infClick.format
          : "application/json",
      legendUrl: layer.legendUrl ?? "",
      legendOptions: layer.legendOptions ?? "",
      legendIconUrl: layer.legendIconUrl ?? "",
      searchUrl: "",
      searchPropertyName: "",
      searchDisplayName: "",
      searchShortDisplayName: "",
      secondaryLabelFields: "",
      searchOutputFormat: "",
      searchGeometryField: "",
      maxZoom: layer.maxZoom >= 0 ? layer.maxZoom : -1,
      minZoom: layer.minZoom >= 0 ? layer.minZoom : -1,
      minMaxZoomAlertOnToggleOnly: layer.minMaxZoomAlertOnToggleOnly,
      infoClickSortType: infClick?.sortMethod ?? "string",
      infoClickSortDesc: infClick?.sortDescending ?? false,
      infoClickSortProperty: infClick?.sortProperty ?? "",
      zIndex:
        inst.zIndex !== 0
          ? inst.zIndex
          : layer.zIndex !== 0
            ? layer.zIndex
            : null,
      geoWebCache:
        typeof optionsRec.geoWebCache === "boolean"
          ? optionsRec.geoWebCache
          : false,
      showAttributeTableButton:
        typeof optionsRec.showAttributeTableButton === "boolean"
          ? optionsRec.showAttributeTableButton
          : false,
      keyword: typeof optionsRec.keyword === "string" ? optionsRec.keyword : "",
      category:
        typeof optionsRec.category === "string" ? optionsRec.category : "",
      layerDisplayDescription:
        typeof optionsRec.layerDisplayDescription === "string"
          ? optionsRec.layerDisplayDescription
          : "",
      ...(typeof optionsRec.defaultCqlFilter === "string" &&
      optionsRec.defaultCqlFilter.length > 0
        ? { defaultCqlFilter: optionsRec.defaultCqlFilter }
        : {}),
      rotateMap: rotateDirection(optionsRec.rotateMap),
      customRatio: layer.customRatio ?? 0,
      style: layer.style ?? "",
      ...commonInfo(),
    });
    return;
  }

  if (bucket === "wmtslayers") {
    const capLayer = wmtsText(wmtsExtras?.layer, selected[0] ?? "");
    const dimensions = wmtsRecord(wmtsExtras?.dimensions);
    const requestEncoding = wmtsText(wmtsExtras?.requestEncoding);
    const imageFormat = wmtsText(wmtsExtras?.imageFormat);
    const crossOrigin = wmtsText(wmtsExtras?.crossOrigin);
    const origins = wmtsOrigins(wmtsExtras);
    const resolutions = Array.isArray(wmtsExtras?.resolutions)
      ? wmtsExtras.resolutions
      : [];
    const matrixIds = Array.isArray(wmtsExtras?.matrixIds)
      ? wmtsExtras.matrixIds
      : [];
    out.wmtslayers.push({
      id: baseId,
      caption: layer.name,
      url: wmtsText(wmtsExtras?.url, svc.url),
      layer: capLayer,
      matrixSet: wmtsText(wmtsExtras?.matrixSet),
      style:
        wmtsExtras?.style !== undefined && wmtsExtras.style !== ""
          ? wmtsExtras.style
          : (layer.style ?? ""),
      ...(requestEncoding ? { requestEncoding } : {}),
      ...(imageFormat ? { imageFormat } : {}),
      ...(dimensions ? { dimensions } : {}),
      projection: svc.projection ?? "",
      opacity: layer.opacity,
      tiled: layer.tiled,
      maxZoom: layer.maxZoom >= 0 ? layer.maxZoom : -1,
      minZoom: layer.minZoom >= 0 ? layer.minZoom : -1,
      // An empty list would replace the client's own defaults, so leave it off.
      ...(origins.length > 0 ? { origins } : {}),
      ...(resolutions.length > 0 ? { resolutions } : {}),
      ...(matrixIds.length > 0 ? { matrixIds } : {}),
      ...(Array.isArray(wmtsExtras?.sizes) ? { sizes: wmtsExtras.sizes } : {}),
      ...(wmtsExtras?.tileSize !== undefined && wmtsExtras.tileSize !== ""
        ? { tileSize: wmtsExtras.tileSize }
        : {}),
      ...(Array.isArray(wmtsExtras?.highDpiVariants)
        ? { highDpiVariants: wmtsExtras.highDpiVariants }
        : {}),
      ...(crossOrigin ? { crossOrigin } : {}),
      visibleAtStart: inst.visibleAtStart,
      attribution: metadata?.attribution ?? "",
      legend: layer.legendUrl ?? "",
      legendIcon: layer.legendIconUrl ?? "",
      rotateMap: wmtsText(wmtsExtras?.rotateMap, "n"),
      drawOrder: inst.zIndex,
    });
    return;
  }

  if (bucket === "vectorlayers") {
    const typename =
      typeof optionsRec.vectorLayerName === "string" &&
      optionsRec.vectorLayerName.length > 0
        ? optionsRec.vectorLayerName
        : (selected[0] ?? "");

    const dataFormat =
      typeof optionsRec.dataFormat === "string" &&
      optionsRec.dataFormat.length > 0
        ? optionsRec.dataFormat
        : "WFS";

    appendToBucket("vectorlayers", out, {
      id: baseId,
      caption: layer.name,
      url: svc.url,
      serverType: svc.serverType,
      projection: svc.projection ?? "",
      version: svc.version ?? "1.1.0",
      layers: selected,
      layer: typename,
      dataFormat,
      geometryField: "geom",
      outputFormat: dataFormat,
      searchFields: [],
      aliasDict:
        typeof optionsRec.aliasDict === "string" ? optionsRec.aliasDict : "",
      infobox:
        infClick?.definition ??
        (typeof optionsRec.infoboxSummary === "string"
          ? optionsRec.infoboxSummary
          : ""),
      displayFields: clientFieldList(
        infClick?.displayFields ?? optionsRec.displayFields
      ),
      secondaryLabelFields: clientFieldList(
        infClick?.secondaryLabelFields ?? optionsRec.secondaryLabelFields
      ),
      shortDisplayFields: clientFieldList(
        infClick?.shortDisplayFields ?? optionsRec.shortDisplayFields
      ),
      infoclickIcon: infClick?.icon ?? "",
      attribution: metadata?.attribution ?? "",
      opacity: layer.opacity,
      maxZoom: layer.maxZoom >= 0 ? layer.maxZoom : -1,
      minZoom: layer.minZoom >= 0 ? layer.minZoom : -1,
      visibleAtStart: inst.visibleAtStart,
      hideExpandArrow: layer.hideExpandArrow === true,
      timeSliderVisible: layer.timeSliderVisible === true,
      timeSliderStart: layer.timeSliderStart ?? "",
      timeSliderEnd: layer.timeSliderEnd ?? "",
      filterable: optionsRec.filterable === true,
      filterAttribute: clientScalar(optionsRec.filterAttribute),
      filterComparer: clientScalar(optionsRec.filterComparer, "eq"),
      filterValue: clientScalar(optionsRec.filterValue),
      icon: clientScalar(optionsRec.icon),
      fillColor: clientScalar(optionsRec.fillColor),
      lineColor: clientScalar(optionsRec.lineColor),
      lineStyle: clientScalar(optionsRec.lineStyle),
      lineWidth: clientScalar(optionsRec.lineWidth),
      pointSize: clientScalar(optionsRec.pointSize),
      symbolXOffset: clientScalar(optionsRec.symbolXOffset, "0"),
      symbolYOffset: clientScalar(optionsRec.symbolYOffset, "0"),
      sldUrl: clientScalar(optionsRec.sldUrl),
      sldText: clientScalar(optionsRec.sldText),
      sldStyle: clientScalar(optionsRec.sldStyle, "Default Styler"),
      queryable:
        (infClick ? infClick.active !== false : layer.infoClickActive !== false) &&
        inst.infoClickActive !== false,
      infoClickSortType: infClick?.sortMethod ?? "string",
      infoClickSortDesc: infClick?.sortDescending ?? false,
      infoClickSortProperty: infClick?.sortProperty ?? "",
      content: typeof optionsRec.content === "string" ? optionsRec.content : "",
      extent: Array.isArray(optionsRec.extent) ? optionsRec.extent : [],
      legend: clientScalar(infClick?.legend) || (layer.legendUrl ?? ""),
      legendIcon:
        clientScalar(infClick?.legendIcon) || (layer.legendIconUrl ?? ""),
      rotateMap: rotateDirection(optionsRec.rotateMap),
      infoOpenDataLink: openDataLink(metadata?.urlOpenData),
      drawOrder: inst.zIndex,
      infoVisible:
        layer.showMetadata === true ||
        (metadata?.url != null && metadata.url.length > 0),
      infoTitle: metadata?.title ?? null,
      infoText:
        typeof optionsRec.vectorInfoText === "string"
          ? optionsRec.vectorInfoText
          : (metadata?.description ?? null),
      infoUrl: metadata?.url ?? null,
      infoUrlText: metadata?.urlTitle ?? null,
      infoOwner: metadata?.owner ?? null,
      zIndex:
        inst.zIndex !== 0
          ? inst.zIndex
          : layer.zIndex !== 0
            ? layer.zIndex
            : null,
    });
    return;
  }

  if (bucket === "arcgislayers") {
    out.arcgislayers.push({
      id: baseId,
      caption: layer.name,
      url: svc.url,
      layers: selected.length > 0 ? selected : ([] as string[]),
      opacity: layer.opacity,
      visibleAtStart: inst.visibleAtStart,
      projection: svc.projection ?? "",
      legend: layer.legendUrl ?? "",
      queryable: true,
      singleTile: true,
      ...commonInfo(),
    });
  }
}

function appendToBucket(
  bucket: Exclude<ClientLayerBucket, "wmslayers" | "wmtslayers">,
  out: HajkLegacyLayersConfigDocument,
  vecEntry: Record<string, unknown>
) {
  switch (bucket) {
    case "wfslayers":
      out.wfslayers.push(vecEntry);
      break;
    case "vectorlayers":
      out.vectorlayers.push(vecEntry);
      break;
    case "wfstlayers":
      out.wfstlayers.push(vecEntry);
      break;
    default:
      break;
  }
}
