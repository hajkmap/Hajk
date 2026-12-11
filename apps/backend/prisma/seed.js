import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import fs from "fs";
import path from "path";

if (!process.env.PG_CONNECTION_STRING) {
  throw new Error("PG_CONNECTION_STRING must be set before seeding.");
}

const getSchemaFromConnectionString = (connectionString) => {
  try {
    return new URL(connectionString).searchParams.get("schema") ?? undefined;
  } catch {
    return undefined;
  }
};

const prisma = new PrismaClient({
  adapter: new PrismaPg(
    {
      connectionString: process.env.PG_CONNECTION_STRING,
    },
    { schema: getSchemaFromConnectionString(process.env.PG_CONNECTION_STRING) }
  ),
});

const DEFAULT_PROJECTION_CODE = "EPSG:3006";

/** The AD groups a map file names in visibleForGroups, each once. */
const adGroupsOf = (value) =>
  Array.isArray(value)
    ? [
        ...new Set(
          value
            .map((group) => String(group).trim())
            .filter((group) => group !== "")
        ),
      ]
    : [];

const sameAdGroups = (a, b) =>
  a.length === b.length && a.every((group) => b.includes(group));

/** InfoClickSettings stores the display-field lists as one comma-separated string. */
const commaList = (value) => {
  const items = Array.isArray(value)
    ? value
    : typeof value === "string"
      ? value.split(",")
      : [];
  const text = items
    .map((item) => (item == null ? "" : String(item).trim()))
    .filter((item) => item.length > 0)
    .join(", ");
  return text.length > 0 ? text : undefined;
};

const textOrUndefined = (value) =>
  typeof value === "string" && value.trim() !== "" ? value : undefined;

/** Vector and search: one infoclick, stored on the InfoClickSettings columns. */
const infoClickColumnsFromLayer = (layer) => ({
  definition: textOrUndefined(layer.infobox) ?? textOrUndefined(layer.definition),
  icon: textOrUndefined(layer.infoclickIcon) ?? textOrUndefined(layer.icon),
  active: typeof layer.queryable === "boolean" ? layer.queryable : undefined,
  displayFields: commaList(layer.displayFields ?? layer.searchDisplayName),
  secondaryLabelFields: commaList(layer.secondaryLabelFields),
  shortDisplayFields: commaList(
    layer.shortDisplayFields ?? layer.searchShortDisplayName,
  ),
  legend: textOrUndefined(layer.legend),
  legendIcon: textOrUndefined(layer.legendIcon),
});

/**
 * One layers.json layersInfo row, stored with the InfoClickSettings names.
 * `fallbackDefinition` fills a row that has no template of its own.
 */
const infoClickRowFromLayersInfo = (row, fallbackDefinition) => {
  if (!row || typeof row !== "object") return null;
  const id = typeof row.id === "string" ? row.id : "";
  if (!id) return null;
  const definition =
    textOrUndefined(row.infobox) ??
    textOrUndefined(row.definition) ??
    fallbackDefinition;
  const icon = textOrUndefined(row.infoclickIcon) ?? textOrUndefined(row.icon);
  const displayFields = commaList(row.searchDisplayName ?? row.displayFields);
  const secondaryLabelFields = commaList(row.secondaryLabelFields);
  const shortDisplayFields = commaList(
    row.searchShortDisplayName ?? row.shortDisplayFields,
  );
  return {
    id,
    caption: typeof row.caption === "string" ? row.caption : "",
    style: typeof row.style === "string" ? row.style : "",
    ...(definition ? { definition } : {}),
    ...(icon ? { icon } : {}),
    active: row.queryable === true || row.active === true,
    ...(displayFields ? { displayFields } : {}),
    ...(secondaryLabelFields ? { secondaryLabelFields } : {}),
    ...(shortDisplayFields ? { shortDisplayFields } : {}),
    ...(textOrUndefined(row.legend) ? { legend: row.legend } : {}),
    ...(textOrUndefined(row.legendIcon) ? { legendIcon: row.legendIcon } : {}),
    ...(row.searchUrl != null ? { searchUrl: row.searchUrl } : {}),
    ...(row.searchPropertyName != null
      ? { searchPropertyName: row.searchPropertyName }
      : {}),
    ...(row.searchOutputFormat != null
      ? { searchOutputFormat: row.searchOutputFormat }
      : {}),
    ...(row.searchGeometryField != null
      ? { searchGeometryField: row.searchGeometryField }
      : {}),
    ...(row.hasLabelStyle === true ? { hasLabelStyle: true } : {}),
    ...(textOrUndefined(row.labelStyle) ? { labelStyle: row.labelStyle } : {}),
  };
};

/** WMS: one entry per sublayer, stored on InfoClickSettings.options. */
const infoClickOptionsFromLayer = (layer, selectedLayers) =>
  withLayerLabelStyle(
    layer,
    selectedLayers,
    infoClickRowsFromLayer(layer, selectedLayers)
  );

const infoClickRowsFromLayer = (layer, selectedLayers) => {
  const fallback = textOrUndefined(layer.infobox);
  const rows = Array.isArray(layer.layersInfo) ? layer.layersInfo : [];
  if (rows.length === 0) {
    if (!fallback) return [];
    return selectedLayers.map((id) => ({
      id,
      caption: "",
      style: "",
      definition: fallback,
      active: layer.queryable !== false,
    }));
  }
  return rows
    .map((row) => infoClickRowFromLayersInfo(row, fallback))
    .filter((row) => row != null);
};

/**
 * An older layers.json sets `hasLabelStyle` on a layer with one sublayer
 * instead of on the sublayer, which is where v3 keeps it.
 */
const withLayerLabelStyle = (layer, selectedLayers, rows) => {
  if (layer.hasLabelStyle !== true || selectedLayers.length !== 1) return rows;
  const [id] = selectedLayers;
  if (rows.some((row) => row.id === id)) {
    return rows.map((row) =>
      row.id === id ? { ...row, hasLabelStyle: true } : row
    );
  }
  return [
    ...rows,
    {
      id,
      caption: "",
      style: "",
      active: layer.queryable !== false,
      hasLabelStyle: true,
    },
  ];
};

// Known plugin types available in the client. Each Tool instance references
// one of these. Types found in map configs but missing here are upserted
// with the type name as title.
const KNOWN_TOOL_TYPES = [
  { type: "anchor", title: "Dela" },
  { type: "attributeeditor", title: "Attributredigerare" },
  { type: "bookmarks", title: "Bokmärken" },
  { type: "buffer", title: "Buffra" },
  { type: "collector", title: "Tyck till" },
  { type: "commandpalette", title: "Kommandopanel" },
  { type: "coordinates", title: "Visa koordinat" },
  { type: "documenthandler", title: "Dokumenthanterare" },
  { type: "dummy", title: "Dummy (testplugin)" },
  { type: "edit", title: "Redigera" },
  { type: "externalLinks", title: "Externa länkar" },
  { type: "feedback", title: "Tyck till (feedback)" },
  { type: "floodsimulator", title: "Översvämning" },
  { type: "fmeserver", title: "FME-server" },
  { type: "infoclick", title: "Infoklick" },
  { type: "infodialog", title: "Infodialog" },
  { type: "information", title: "Om kartan" },
  { type: "layercomparer", title: "Lagerjämförare" },
  { type: "layerswitcher", title: "Lagerhanterare" },
  { type: "location", title: "Positionera" },
  { type: "measurer", title: "Mät" },
  { type: "preset", title: "Snabbval" },
  { type: "print", title: "Utskrift" },
  { type: "routing", title: "Navigation" },
  { type: "search", title: "Sök" },
  { type: "sketch", title: "Rita" },
  { type: "streetview", title: "Gatuvy" },
  { type: "timeslider", title: "Tidslinje" },
];

// The client matches plugin types case-insensitively, so a map config may
// spell a known type differently ("AttributeEditor").
function toKnownToolType(type) {
  const known = KNOWN_TOOL_TYPES.find(
    (k) => k.type.toLowerCase() === type.toLowerCase()
  );
  return known ? known.type : type;
}

const TOOL_TARGETS = new Set(["toolbar", "left", "right", "control"]);

function toOptionNumber(value) {
  if (typeof value === "number") return Number.isNaN(value) ? undefined : value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isNaN(parsed) ? undefined : parsed;
  }
  return undefined;
}

/**
 * Tools whose map-file options are a list, and the key v3 keeps that list
 * under; see LIST_OPTIONS_KEY in server/apis/v3/utils/tool-list-options.ts,
 * which turns it back into a list for the client.
 */
const LIST_OPTIONS_KEY = { infodialog: "dialogs" };

/**
 * A tool's options as an object. A list (InfoDialog's dialogs) is wrapped
 * under its key, instead of being spread into an object with keys "0", "1" …
 */
function toolOptionsObject(type, options) {
  if (!Array.isArray(options)) return options ?? {};
  const key = LIST_OPTIONS_KEY[type];
  if (key === undefined) {
    console.warn(
      `  Tool ${type} has a list as options, which v3 doesn't read; kept under "items".`
    );
    return { items: options };
  }
  return { [key]: options };
}

function toolsOnMapsOptions(toolOptions) {
  const options = {};
  if (TOOL_TARGETS.has(toolOptions.target)) {
    options.target = toolOptions.target;
  }
  if (toolOptions.position === "left" || toolOptions.position === "right") {
    options.position = toolOptions.position;
  }
  const width = toOptionNumber(toolOptions.width);
  if (width !== undefined) options.width = width;
  const height = toOptionNumber(toolOptions.height);
  if (height !== undefined) options.height = height;
  return options;
}

// layerswitcher options hold map-specific groups/baselayers used when seeding
// the maps' layer trees — keep one Tool instance per map for that type.
const PER_MAP_TOOL_TYPES = new Set(["layerswitcher"]);
const jsonToDisplayLayerId = new Map();
const jsonToSearchLayerId = new Map();
const jsonToEditingLayerId = new Map();
/**
 * Tool instances by toolInstanceKey(): maps whose map files give a tool the
 * same options share one instance; other options make another instance.
 */
const seededToolsByKey = new Map();
/** Each seeded tool instance's type and maps, to name them. */
const seededToolMaps = new Map();

/** Tool options that are the map's own: ToolsOnMaps keeps them, per map. */
const PER_MAP_TOOL_OPTION_KEYS = new Set([
  "target",
  "position",
  "width",
  "height",
  "active",
]);

/** JSON with the object keys sorted, so equal options give equal text. */
function stableStringify(value) {
  if (Array.isArray(value)) {
    return `[${value.map(stableStringify).join(",")}]`;
  }
  if (value && typeof value === "object") {
    return `{${Object.keys(value)
      .sort()
      .filter((key) => value[key] !== undefined)
      .map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value) ?? "null";
}

/** Equal for two map files' tools that can share one tool instance. */
function toolInstanceKey(type, toolOptions) {
  const { visibleForGroups, ...options } = toolOptions;
  const shared = Object.fromEntries(
    Object.entries(options).filter(
      ([key]) => !PER_MAP_TOOL_OPTION_KEYS.has(key)
    )
  );
  return stableStringify({
    type,
    visibleForGroups: [...adGroupsOf(visibleForGroups)].sort(),
    options: shared,
  });
}

const generateRandomName = () => {
  const adjectives = [
    "hidden",
    "ancient",
    "vast",
    "mysterious",
    "uncharted",
    "remote",
    "scenic",
    "explored",
    "rugged",
    "legendary",
    "charted",
    "fabled",
    "enigmatic",
    "wild",
    "endless",
  ];

  const nouns = [
    "path",
    "trail",
    "route",
    "compass",
    "ridge",
    "valley",
    "summit",
    "waypoint",
    "island",
    "horizon",
    "landmark",
    "canyon",
    "terrain",
    "district",
    "region",
    "atlas",
    "globe",
    "map",
    "boundary",
    "zone",
  ];

  return `${adjectives[Math.floor(Math.random() * adjectives.length)]}-${
    nouns[Math.floor(Math.random() * nouns.length)]
  }-${(Math.floor(Math.random() * 9999) + 1).toString().padStart(4, "0")}`;
};

function replaceNullWithUndefined(arr) {
  return arr.map((layer) => {
    return Object.fromEntries(
      Object.entries(layer).map(([key, value]) => [
        key,
        value === null ? undefined : value,
      ])
    );
  });
}

async function getAvailableMaps() {
  try {
    const dir = path.join(process.cwd(), "App_Data");
    // List dir contents, the second parameter will ensure we get Dirent objects
    const dirContents = await fs.promises.readdir(dir, {
      withFileTypes: true,
    });
    const availableMaps = dirContents
      .filter(
        (entry) =>
          // Filter out only files (we're not interested in directories).
          entry.isFile() &&
          // Filter out the special case, layers.json file.
          entry.name !== "layers.json" &&
          // Only JSON files
          entry.name.endsWith(".json")
      )
      // Create an array using name of each Dirent object, remove file extension
      .map((entry) => entry.name.replace(".json", ""));
    return availableMaps;
  } catch (error) {
    return { error };
  }
}

async function readMapConfigAndPopulateMap(file) {
  console.log(`START MAP CONFIG "${file}"`);

  // Start by reading the existing JSON config
  const pathToFile = path.join(process.cwd(), "App_Data", `${file}.json`);
  const text = await fs.promises.readFile(pathToFile, "utf-8");
  const mapConfig = await JSON.parse(text);

  // First take care of projections. Each map will have a bunch of them.
  // Before we can connect the current map's projections to our
  // collection of Projections, we must ensure that we've populated
  // the Projection model.
  // We do want to skip duplicates as each projection code should be unique.
  console.log("Creating projections…");
  const proj = await prisma.projection.createMany({
    data: mapConfig.projections,
    skipDuplicates: true,
  });
  console.log(`Created ${proj.count} new projections`);

  // Now when all projections used by this current map exist in the
  // Projection model, we can prepare an object that will connect
  // the used projections with those in our model.
  const projectionsToConnect = mapConfig.projections.map((p) => {
    return { code: p.code };
  });
  console.log(
    `Connected ${projectionsToConnect.length} projections to map ${file}`
  );

  // Tools are a shared catalog (ToolsOnMaps links them to maps), matching
  // map-duplicate behaviour. Maps whose tool of a type has the same options
  // share one instance; layerswitcher stays per-map because its options carry
  // that map's groups/baselayers.
  console.log("Creating tools…");
  const toolsToConnectToMap = [];
  const toolIdsOnThisMap = new Set();
  for await (const t of mapConfig.tools) {
    const toolType = toKnownToolType(t.type);

    // map_1.json still lists the removed "measure" plugin. Don't create it.
    if (toolType === "measure") {
      console.log(`  Skipping deprecated ${toolType} tool`);
      continue;
    }

    // Make sure the tool type exists — map configs may contain types
    // missing from KNOWN_TOOL_TYPES.
    await prisma.toolType.upsert({
      where: { type: toolType },
      update: {},
      create: { type: toolType, title: toolType },
    });

    const toolOptions = toolOptionsObject(toolType, t.options);
    if (toolType === "layerswitcher") {
      const groupCount = Array.isArray(toolOptions.groups)
        ? toolOptions.groups.length
        : 0;
      const baselayerCount = Array.isArray(toolOptions.baselayers)
        ? toolOptions.baselayers.length
        : 0;
      console.log(
        `  layerswitcher options from ${file}.json: ${groupCount} root group(s), ${baselayerCount} baselayer(s)`
      );
    }

    const perMap = PER_MAP_TOOL_TYPES.has(toolType);
    const key = toolInstanceKey(toolType, toolOptions);
    let toolId = !perMap ? seededToolsByKey.get(key) : undefined;

    if (toolId == null) {
      const { visibleForGroups, ...instanceOptions } = toolOptions;
      const adGroups = adGroupsOf(visibleForGroups);
      const tool = await prisma.toolInstance.create({
        data: {
          type: toolType,
          options: instanceOptions,
          // A layerswitcher's groups decide who gets its map, see the map below.
          visibleForGroups: toolType === "layerswitcher" ? [] : adGroups,
        },
      });
      toolId = tool.id;
      seededToolMaps.set(toolId, { type: toolType, maps: [] });

      if (!perMap) {
        seededToolsByKey.set(key, toolId);
      }
    } else {
      console.log(`  Reusing existing ${toolType} tool #${toolId}`);
    }

    // Same shared tool must not be linked twice to one map (@@id mapName+toolId).
    if (toolIdsOnThisMap.has(toolId)) {
      console.log(
        `  Skipping duplicate ${toolType} on map ${file} (already linked)`
      );
      continue;
    }
    toolIdsOnThisMap.add(toolId);
    seededToolMaps.get(toolId).maps.push(file);

    toolsToConnectToMap.push({
      toolId,
      mapName: file,
      index: t.index,
      active: toolOptions.active !== false,
      options: toolsOnMapsOptions(toolOptions),
    });
  }

  // Finally we can create the map
  console.log("Creating map…");
  const mapProjectionCode =
    mapConfig.map?.projection || projectionsToConnect[0]?.code || DEFAULT_PROJECTION_CODE;
  const mapProjection = await prisma.projection.findUnique({
    where: { code: mapProjectionCode },
  });
  await prisma.map.create({
    data: {
      name: file, // We use the file name as our unique map identifier
      // All map options as-is, as JSON. Whether the map is listed in the map
      // selector was the layerswitcher's dropdownThemeMaps.
      options: {
        ...mapConfig.map,
        showInMapSelector:
          mapConfig.tools.find((t) => t.type === "layerswitcher")?.options
            ?.dropdownThemeMaps === true,
      },
      // Who gets the map: the AD groups the map file gives its layerswitcher.
      visibleForGroups: adGroupsOf(
        mapConfig.tools.find((t) => t.type === "layerswitcher")?.options
          ?.visibleForGroups
      ),
      ...(mapProjection
        ? { projection: { connect: { id: mapProjection.id } } }
        : {}),
      projections: {
        connect: projectionsToConnect,
      },
      // Tools and layers can't be connected here like projections because
      // they use explicit m-n relations (ToolsOnMaps, LayerInstance).
      // They are connected in the steps below.
    },
  });

  const connectedTools = await prisma.toolsOnMaps.createMany({
    data: toolsToConnectToMap,
  });
  console.log(`Connected ${connectedTools.count} tools to map ${file}`);

  console.log(`END MAP CONFIG "${file}"\n\n`);
}

function wmtsOptionsFromLegacyLayer(layer) {
  const wmts = {
    layer: layer.layer,
    url: layer.url,
    matrixSet: layer.matrixSet,
    style: layer.style,
    requestEncoding: layer.requestEncoding,
    imageFormat: layer.imageFormat,
    dimensions: layer.dimensions,
    origins: layer.origins ?? layer.origin,
    resolutions: layer.resolutions,
    matrixIds: layer.matrixIds,
    sizes: layer.sizes,
    tileSize: layer.tileSize,
    highDpiVariants: layer.highDpiVariants,
    crossOrigin: layer.crossOrigin,
    rotateMap: layer.rotateMap,
  };
  const defined = Object.fromEntries(
    Object.entries(wmts).filter(([, value]) => value !== undefined && value !== null)
  );
  return Object.keys(defined).length > 0 ? defined : undefined;
}

/**
 * Projections layers.json may name that no map file lists, with their proj4
 * definition, so the seed can create them.
 */
const EXTRA_PROJECTION_DEFINITIONS = {
  "CRS:84": "+proj=longlat +datum=WGS84 +no_defs",
};

/**
 * The code of the projection a service gets for a layer's `projection`. The
 * map files' projections exist by now; one of EXTRA_PROJECTION_DEFINITIONS
 * is created when a layer names it. Another unknown one is replaced by the
 * default, with a warning.
 */
async function serviceProjectionCode(code) {
  if (!code) return DEFAULT_PROJECTION_CODE;
  if (await prisma.projection.findUnique({ where: { code } })) return code;

  const definition = EXTRA_PROJECTION_DEFINITIONS[code];
  if (definition !== undefined) {
    await prisma.projection.create({ data: { code, definition } });
    console.log(`Created projection ${code}, which a layer names`);
    return code;
  }

  console.warn(
    `A layer names projection ${code}, which no map file lists; its service gets ${DEFAULT_PROJECTION_CODE}.`
  );
  return DEFAULT_PROJECTION_CODE;
}

/** A layers.json `serverType` as a ServerType; a service type's default. */
function toServerType(serverType, type) {
  switch (String(serverType ?? "").toLowerCase()) {
    case "qgis":
      return "QGIS_SERVER";
    case "mapserver":
      return "MAPSERVER";
    case "arcgis":
      return "ARCGIS";
    case "geoserver":
      return "GEOSERVER";
    default:
      return type === "ARCGIS" ? "ARCGIS" : "GEOSERVER";
  }
}

/** The fields of the service a layers.json layer is on. */
function legacyServiceFields(type, layer) {
  return {
    type,
    url: layer.url,
    serverType: toServerType(layer.serverType, type),
    version: layer.version || undefined,
    getMapUrl: textOrUndefined(layer.customGetMapUrl),
    // None: the layer is drawn in the map's projection.
    projection: layer.projection || undefined,
  };
}

/** Equal for layers that can share a service. */
const serviceKey = (fields) =>
  JSON.stringify([
    fields.type,
    fields.url,
    fields.serverType,
    fields.version ?? null,
    fields.getMapUrl ?? null,
    fields.projection ?? null,
  ]);

/**
 * A vector layer's options that the translator reads from DisplayLayer.options
 * (style, filter, data format …), as layers.json has them.
 */
const VECTOR_OPTION_KEYS = [
  "dataFormat",
  "content",
  "icon",
  "symbolXOffset",
  "symbolYOffset",
  "pointSize",
  "lineWidth",
  "lineStyle",
  "lineColor",
  "fillColor",
  "sldUrl",
  "sldText",
  "sldStyle",
  "filterable",
  "filterAttribute",
  "filterComparer",
  "filterValue",
  "displayFields",
  "secondaryLabelFields",
  "shortDisplayFields",
];

function vectorOptionsFromLegacyLayer(layer) {
  return Object.fromEntries(
    VECTOR_OPTION_KEYS.filter((key) => layer[key] !== undefined).map((key) => [
      key,
      layer[key],
    ])
  );
}

const extractServiceTypeFromKey = (key) => {
  switch (key) {
    case "wmtslayers":
      return "WMTS";
    case "wmslayers":
      return "WMS";
    case "wfslayers":
      return "WFS";
    case "vectorlayers":
      return "VECTOR";
    case "wfstlayers":
      return "WFST";
    case "arcgislayers":
      return "ARCGIS";
  }
};

const LAYER_KIND_BY_JSON_KEY = {
  wmslayers: "display",
  wmtslayers: "display",
  vectorlayers: "display",
  arcgislayers: "display",
  wfslayers: "search",
  wfstlayers: "editing",
};

async function readAndPopulateLayers() {
  try {
    const pathToFile = path.join(process.cwd(), "App_Data", `layers.json`);
    const text = await fs.promises.readFile(pathToFile, "utf-8");
    const layersCollection = await JSON.parse(text);

    // serviceKey() -> the service's fields and owner.
    const servicesCollection = new Map();
    const serviceIdByKey = new Map();

    for (const [key, layers] of Object.entries(layersCollection)) {
      // Prisma behaves better (uses default values) if the supplied value is undefined instead of null.. Let's do some cleanup.
      const cleanedLayers = replaceNullWithUndefined(layers);

      const type = extractServiceTypeFromKey(key);

      // One service per url and type, and per version, server type,
      // projection and GetMap url where the layers on a url differ in them.
      for (const layer of cleanedLayers) {
        const fields = legacyServiceFields(type, layer);
        const key = serviceKey(fields);
        if (!servicesCollection.has(key)) {
          servicesCollection.set(key, {
            fields,
            owner: layer.owner || layer.infoOwner,
          });
        }
      }
    }

    for (const [key, { fields, owner }] of servicesCollection) {
      const { projection, ...service } = fields;
      const created = await prisma.service.create({
        data: {
          ...service,
          name: generateRandomName(),
          metadata: { create: { owner: owner, created: new Date() } },
          // A layer without a projection is drawn in the map's: its service
          // gets none.
          ...(projection
            ? {
                projection: {
                  connect: { code: await serviceProjectionCode(projection) },
                },
              }
            : {}),
        },
      });
      serviceIdByKey.set(key, created.id);
    }

    console.log(`Created ${servicesCollection.size} services`);
    const servicesPerUrl = new Map();
    for (const { fields } of servicesCollection.values()) {
      const urlKey = `${fields.type} ${fields.url}`;
      servicesPerUrl.set(urlKey, (servicesPerUrl.get(urlKey) ?? 0) + 1);
    }
    const splitUrls = [...servicesPerUrl].filter(([, count]) => count > 1);
    if (splitUrls.length > 0) {
      console.log(
        `Layers on these urls differ in version, server type, projection or GetMap url, so the url has several services:\n  ${splitUrls
          .map(([urlKey, count]) => `${urlKey} (${count})`)
          .join("\n  ")}`
      );
    }

    // Loop through each layer and create them in the database
    for (const [key, layers] of Object.entries(layersCollection)) {
      // Prisma behaves better (uses default values) if the supplied value is undefined instead of null.. Let's do some cleanup.
      const cleanedLayers = replaceNullWithUndefined(layers);

      // Look out for duplicates!
      const dupes = cleanedLayers
        .map((e) => e.id)
        .filter((e, i, a) => a.indexOf(e) !== i);
      // Abort if found (we can't continue because we
      // enforce unique JSON ids within each bucket
      if (dupes.length !== 0) {
        throw new Error(
          `Found duplicate layer id(s): ${dupes.toString()}. Please remove the duplicate entry/ies from your layers.json and retry.`
        );
      }

      const type = extractServiceTypeFromKey(key);
      const layerKind = LAYER_KIND_BY_JSON_KEY[key];

      for (const layer of cleanedLayers) {
        const service = {
          id: serviceIdByKey.get(serviceKey(legacyServiceFields(type, layer))),
        };

        const selectedLayers = Array.isArray(layer.layers)
          ? layer.layers
          : layer.layer
            ? [layer.layer]
            : [];

        if (layerKind === "search") {
          const createdLayer = await prisma.searchLayer.create({
            data: {
              name: layer.caption,
              internalName: layer.internalLayerName || generateRandomName(),
              selectedLayers,
              visibleForGroups: adGroupsOf(layer.visibleForGroups),
              searchFields:
                layer.searchFields ||
                (typeof layer.searchPropertyName === "string"
                  ? layer.searchPropertyName.split(",")
                  : layer.searchPropertyName || []),
              outputFormat: layer.outputFormat || undefined,
              geometryField: layer.geometryField || layer.searchGeometryField,
              aliasDict: layer.aliasDict,
              zIndex: layer.zIndex ?? 0,
              service: { connect: { id: service.id } },
              metadata: {
                create: {
                  title: layer.infoTitle,
                  description: layer.infoText,
                  url: layer.infoUrl,
                  urlTitle: layer.infoUrlText,
                  owner: layer.infoOwner,
                  urlOpenData: layer.infoOpenDataLink || undefined,
                  attribution: layer.attribution || undefined,
                  created: new Date(),
                },
              },
              infoClickSettings: {
                create: infoClickColumnsFromLayer(layer),
              },
              options: {},
            },
          });
          jsonToSearchLayerId.set(layer.id, createdLayer.id);
        } else if (layerKind === "editing") {
          const createdLayer = await prisma.editingLayer.create({
            data: {
              name: layer.caption,
              internalName: layer.internalLayerName || generateRandomName(),
              selectedLayers,
              visibleForGroups: adGroupsOf(layer.visibleForGroups),
              geometryField: layer.geometryField || layer.searchGeometryField,
              service: { connect: { id: service.id } },
              options: {
                uri: layer.uri,
                idField: layer.idField,
                forceZ: layer.forceZ,
                editPoint: layer.editPoint || layer.editMultiPoint,
                editLine: layer.editLine || layer.editMultiLine,
                editPolygon: layer.editPolygon || layer.editMultiPolygon,
                allowMultiGeometries: layer.allowMultiGeom,
                editableFields: layer.editableFields,
                nonEditableFields: layer.nonEditableFields,
              },
            },
          });
          jsonToEditingLayerId.set(layer.id, createdLayer.id);
        } else {
          const legacyWmts =
            type === "WMTS" ? wmtsOptionsFromLegacyLayer(layer) : undefined;
          const options = {
            useCustomDpiList: layer.useCustomDpiList,
            customDpiList: layer.customDpiList,
            showAttributeTableButton: layer.showAttributeTableButton,
            rotateMap: layer.rotateMap,
            ...(type === "VECTOR" ? vectorOptionsFromLegacyLayer(layer) : {}),
            ...(legacyWmts ? { wmts: legacyWmts } : {}),
          };

          // The layers.json id, so that links, bookmarks and documents that
          // name it keep working (Client translates it). Ids are unique per
          // bucket only: a clash keeps the first.
          const legacyId = String(layer.id);
          const legacyIdTaken = jsonToDisplayLayerId.has(layer.id);
          if (legacyIdTaken) {
            console.warn(
              `Layer id ${legacyId} (${key}) is already a display layer's legacy id; this one gets none.`
            );
          }
          const createdLayer = await prisma.displayLayer.create({
            data: {
              name: layer.caption,
              internalName: layer.internalLayerName || generateRandomName(),
              legacyId: legacyIdTaken ? undefined : legacyId,
              selectedLayers,
              visibleForGroups: adGroupsOf(layer.visibleForGroups),
              legendUrl: layer.legend,
              legendIconUrl: layer.legendIcon,
              opacity: layer.opacity,
              minZoom: layer.minZoom,
              maxZoom: layer.maxZoom,
              minMaxZoomAlertOnToggleOnly: layer.minMaxZoomAlertOnToggleOnly,
              customRatio: layer.customRatio,
              timeSliderVisible: layer.timeSliderVisible,
              timeSliderStart: layer.timeSliderStart,
              timeSliderEnd: layer.timeSliderEnd,
              singleTile: layer.singleTile,
              tiled: layer.tiled,
              hidpi: layer.hidpi,
              imageFormat: textOrUndefined(layer.imageFormat),
              style: layer.style,
              hideExpandArrow: layer.hideExpandArrow,
              // The info button in the client's layerswitcher.
              showMetadata: layer.infoVisible === true,
              zIndex: layer.zIndex ?? 0,
              service: { connect: { id: service.id } },
              metadata: {
                create: {
                  title: layer.infoTitle,
                  description: layer.infoText,
                  url: layer.infoUrl,
                  urlTitle: layer.infoUrlText,
                  owner: layer.infoOwner,
                  urlOpenData: layer.infoOpenDataLink || undefined,
                  attribution: layer.attribution || undefined,
                  created: new Date(),
                },
              },
              infoClickSettings: {
                create:
                  type === "WMS"
                    ? {
                        format: layer.infoFormat,
                        sortProperty: layer.infoClickSortProperty,
                        sortMethod: layer.infoClickSortType,
                        sortDescending: layer.infoClickSortDesc,
                        options: infoClickOptionsFromLayer(layer, selectedLayers),
                      }
                    : {
                        format: layer.infoFormat,
                        sortProperty: layer.infoClickSortProperty,
                        sortMethod: layer.infoClickSortType,
                        sortDescending: layer.infoClickSortDesc,
                        ...infoClickColumnsFromLayer(layer),
                      },
              },
              options,
            },
          });
          if (!legacyIdTaken) {
            jsonToDisplayLayerId.set(layer.id, createdLayer.id);
          }
        }
      }

      const countByKind = {
        display: await prisma.displayLayer.count({
          where: { service: { type } },
        }),
        search: await prisma.searchLayer.count({
          where: { service: { type } },
        }),
        editing: await prisma.editingLayer.count({
          where: { service: { type } },
        }),
      };

      console.log(
        `Created ${countByKind[layerKind] ?? 0} ${type} ${layerKind} layers`
      );
    }
  } catch (error) {
    // Everything after the layers needs them: stop the seed.
    console.error("Seeding the layers from layers.json failed.");
    throw error;
  }
}

/** Map layer-switcher placement fields onto LayerInstance columns. */
function layerInstancePlacementFromOptions(options = {}) {
  const { drawOrder, visibleAtStart, ...rest } = options;
  return {
    zIndex: typeof drawOrder === "number" ? drawOrder : 0,
    visibleAtStart: Boolean(visibleAtStart),
    options: rest,
  };
}

/**
 * Resolve a layers.json id or an already-remapped DisplayLayer id to the
 * Prisma DisplayLayer primary key.
 */
function resolveDisplayLayerId(jsonOrPrismaId) {
  if (jsonOrPrismaId == null || jsonOrPrismaId === "") {
    return null;
  }
  return jsonToDisplayLayerId.get(jsonOrPrismaId) ?? jsonOrPrismaId;
}

/** True when `from` can reach `to` by following child edges. */
function reaches(childrenByGroup, from, to) {
  const stack = [from];
  const seen = new Set();
  while (stack.length > 0) {
    const current = stack.pop();
    if (current === to) return true;
    if (seen.has(current)) continue;
    seen.add(current);
    for (const child of childrenByGroup.get(current) ?? []) stack.push(child);
  }
  return false;
}

/** Placements in sibling order, keeping the order they were read in for ties. */
const bySiblingIndex = (placements) =>
  [...placements].sort((a, b) => a.index - b.index);

/**
 * Fills the layer trees from each map's layerswitcher Tool.options
 * (App_Data/<map>.json tools[].options.groups / .baselayers):
 * - the groups (Group, with the AD groups in visibleForGroups);
 * - each group's own content (GroupItem): its layers, in order, then the
 *   groups nested under it on every map where it is used. A group used on
 *   several maps holds the layers it has on any of them;
 * - each map's tree (MapTreeItem): its top-level groups. A group nested under
 *   another on only some maps goes in it on those maps only (an ADD in
 *   MapGroupException);
 * - each map's settings for its groups and layers (MapGroupSetting,
 *   MapLayerSetting), where they differ from the defaults;
 * - each map's draw order (MapDrawOrderItem), from the layers' drawOrder;
 * - each map's background layers (LayerInstance, BACKGROUND).
 */
async function populateLayerTrees() {
  const maps = await prisma.map.findMany({
    orderBy: { id: "asc" },
    select: {
      id: true,
      name: true,
      tools: {
        where: { tool: { type: "layerswitcher" } },
        include: { tool: true },
        orderBy: { index: "asc" },
      },
    },
  });
  const knownLayerIds = new Set(
    (await prisma.displayLayer.findMany({ select: { id: true } })).map(
      (layer) => layer.id
    )
  );
  // Map configs may refer to layers that layers.json doesn't have.
  const layerIdOf = (ref) => {
    const id = resolveDisplayLayerId(ref?.id);
    return id != null && knownLayerIds.has(id) ? id : null;
  };

  // Read every map's layerswitcher: its groups wherever they lie (in the
  // order read, so ties in sibling order keep it), its layers in them, its
  // layers' draw order and its background layers.
  const groups = new Map();
  const layersOfGroup = new Map();
  // Each map's layers in each group, in its order: map -> group -> layer ids.
  const layersOfGroupOnMap = new Map();
  const placements = [];
  const layerPlacements = [];
  const drawOrderByMap = new Map();
  const background = [];
  for (const map of maps) {
    const switcher = map.tools[0]?.tool?.options;
    if (!switcher) {
      console.log(
        `No layerswitcher tool options for map "${map.name}" — skipping its layer tree`
      );
      continue;
    }
    const { baselayers = [], groups: roots = [] } = switcher;
    console.log(
      `Populating the layer tree for "${map.name}" from layerswitcher Tool.options (${roots.length} root groups, ${(baselayers || []).length} baselayers)`
    );

    for (const ref of baselayers || []) {
      const layerId = layerIdOf(ref);
      if (!layerId) continue;
      const options = { ...ref };
      delete options.id;
      if (adGroupsOf(options.visibleForGroups).length > 0) {
        console.warn(
          `Map "${map.name}": background layer "${layerId}" has visibleForGroups; AD groups per placement aren't imported (set them on the layer).`
        );
      }
      delete options.visibleForGroups;
      background.push({ mapId: map.id, layerId, options });
    }

    const drawOrder = new Map();
    drawOrderByMap.set(map.name, drawOrder);
    const layersOnThisMap = new Map();
    layersOfGroupOnMap.set(map.name, layersOnThisMap);
    const readGroup = (group, parentId, index) => {
      if (!group?.id) return;
      const known = groups.get(group.id);
      const adGroups = adGroupsOf(group.visibleForGroups);
      const differs =
        known !== undefined && !sameAdGroups(known.visibleForGroups, adGroups);
      if (differs && !known.mixed) {
        console.warn(
          `Map "${map.name}": group "${group.id}" has other visibleForGroups here than where it was read before; the group gets them all (check it in admin).`
        );
      }
      groups.set(group.id, {
        name: known?.name ?? group.name,
        visibleForGroups: [
          ...new Set([...(known?.visibleForGroups ?? []), ...adGroups]),
        ],
        // Warned about once.
        mixed: Boolean(known?.mixed) || differs,
      });
      placements.push({ mapName: map.name, groupId: group.id, parentId, index, group });

      const layerIds = layersOfGroup.get(group.id) ?? [];
      layersOfGroup.set(group.id, layerIds);
      const layerIdsHere = layersOnThisMap.get(group.id) ?? [];
      layersOnThisMap.set(group.id, layerIdsHere);
      for (const ref of group.layers || []) {
        const layerId = layerIdOf(ref);
        if (!layerId) continue;
        if (!layerIds.includes(layerId)) layerIds.push(layerId);
        if (!layerIdsHere.includes(layerId)) layerIdsHere.push(layerId);
        layerPlacements.push({ mapName: map.name, groupId: group.id, layerId, ref });
        const order = typeof ref.drawOrder === "number" ? ref.drawOrder : 0;
        drawOrder.set(layerId, Math.max(drawOrder.get(layerId) ?? -Infinity, order));
        if ((ref.visibleForGroups || []).length > 0) {
          console.warn(
            `Map "${map.name}": layer "${layerId}" in group "${group.id}" has visibleForGroups; AD groups per placement aren't imported (set them on the layer or the group).`
          );
        }
      }
      (group.groups || []).forEach((child, childIndex) =>
        readGroup(child, group.id, childIndex)
      );
    };
    roots.forEach((group, index) => readGroup(group, null, index));
  }

  await prisma.group.createMany({
    data: [...groups].map(([id, group]) => ({
      id,
      name: group.name,
      visibleForGroups: group.visibleForGroups,
    })),
    skipDuplicates: true,
  });

  // Each group's content: the layers it has on every map where it is used,
  // then the groups nested under it on every map (never closing a loop).
  // A map puts its other layers and groups in it as exceptions, below.
  const mapsOfGroup = new Map();
  const nestedUnder = new Map();
  for (const placement of bySiblingIndex(placements)) {
    mapsOfGroup.set(placement.groupId, [
      ...new Set([...(mapsOfGroup.get(placement.groupId) ?? []), placement.mapName]),
    ]);
    if (!placement.parentId) continue;
    const children = nestedUnder.get(placement.parentId) ?? new Map();
    children.set(placement.groupId, [
      ...(children.get(placement.groupId) ?? []),
      placement.mapName,
    ]);
    nestedUnder.set(placement.parentId, children);
  }
  const groupRows = [];
  const childrenByGroup = new Map();
  const lastItemKey = new Map();
  const sharedLayersOfGroup = new Map();
  for (const groupId of groups.keys()) {
    let index = 0;
    const usedOn = mapsOfGroup.get(groupId) ?? [];
    const shared = (layersOfGroup.get(groupId) ?? []).filter((layerId) =>
      usedOn.every((mapName) =>
        layersOfGroupOnMap.get(mapName)?.get(groupId)?.includes(layerId)
      )
    );
    sharedLayersOfGroup.set(groupId, new Set(shared));
    for (const layerId of shared) {
      groupRows.push({ groupId, index: index++, displayLayerId: layerId });
      lastItemKey.set(groupId, `layer:${layerId}`);
    }
    for (const [childId, nestedOn] of nestedUnder.get(groupId) ?? []) {
      if (childId === groupId) continue;
      if (!usedOn.every((mapName) => nestedOn.includes(mapName))) continue;
      if (reaches(childrenByGroup, childId, groupId)) continue;
      childrenByGroup.set(groupId, [...(childrenByGroup.get(groupId) ?? []), childId]);
      groupRows.push({ groupId, index: index++, childGroupId: childId });
      lastItemKey.set(groupId, `group:${childId}`);
    }
  }

  // Each map's tree, the groups it nests differently, its settings and its
  // draw order.
  const treeRows = [];
  const exceptionRows = [];
  const groupSettingRows = [];
  const layerSettingRows = [];
  const drawOrderRows = [];
  for (const map of maps) {
    const onMap = bySiblingIndex(
      placements.filter((placement) => placement.mapName === map.name)
    );
    if (onMap.length === 0) continue;

    const topLevel = [];
    for (const placement of onMap) {
      if (placement.parentId === null && !topLevel.includes(placement.groupId)) {
        topLevel.push(placement.groupId);
      }
    }
    topLevel.forEach((groupId, index) =>
      treeRows.push({ mapName: map.name, index, groupId })
    );

    // A group nested under another on this map only goes in it on this map,
    // after what that group already holds.
    const edges = new Map(
      [...childrenByGroup].map(([id, children]) => [id, [...children]])
    );
    const afterKey = new Map(lastItemKey);
    let exceptionIndex = 0;

    // The layers this map has in a group that not every map has there, each
    // after the layer before it on this map.
    for (const [groupId, layerIds] of layersOfGroupOnMap.get(map.name) ?? []) {
      const shared = sharedLayersOfGroup.get(groupId) ?? new Set();
      let previous = null;
      for (const layerId of layerIds) {
        if (!shared.has(layerId)) {
          exceptionRows.push({
            mapName: map.name,
            groupId,
            kind: "ADD",
            index: exceptionIndex++,
            displayLayerId: layerId,
            afterKey: previous,
          });
        }
        previous = `layer:${layerId}`;
      }
      // Groups the map adds come after its layers, unless the group's own
      // groups already do.
      const last = afterKey.get(groupId);
      if (
        previous !== null &&
        (last === undefined || last.startsWith("layer:"))
      ) {
        afterKey.set(groupId, previous);
      }
    }

    for (const { parentId, groupId: childId } of onMap) {
      if (!parentId || (edges.get(parentId) ?? []).includes(childId)) continue;
      if (reaches(edges, childId, parentId)) continue;
      edges.set(parentId, [...(edges.get(parentId) ?? []), childId]);
      exceptionRows.push({
        mapName: map.name,
        groupId: parentId,
        kind: "ADD",
        index: exceptionIndex++,
        childGroupId: childId,
        afterKey: afterKey.get(parentId) ?? null,
      });
      afterKey.set(parentId, `group:${childId}`);
    }

    // Settings, where they differ from the defaults; a group placed twice on
    // the map takes its first placement's.
    const seenGroups = new Set();
    for (const { groupId, group } of onMap) {
      if (seenGroups.has(groupId)) continue;
      seenGroups.add(groupId);
      const name = group.name?.trim() ?? "";
      const row = {
        mapName: map.name,
        groupId,
        name: name && name !== groups.get(groupId).name ? name : null,
        toggled: Boolean(group.toggled),
        expanded: Boolean(group.expanded),
        exclusive: Boolean(group.exclusive),
        infoGroupVisible: Boolean(group.infogroupvisible),
        infoGroupTitle: group.infogrouptitle || "",
        infoGroupText: group.infogrouptext || "",
        infoGroupUrl: group.infogroupurl || "",
        infoGroupUrlText: group.infogroupurltext || "",
        infoGroupOpenDataLink: group.infogroupopendatalink || "",
        infoGroupOwner: group.infogroupowner || "",
      };
      if (
        row.name !== null ||
        row.toggled ||
        row.expanded ||
        row.exclusive ||
        row.infoGroupVisible ||
        [
          row.infoGroupTitle,
          row.infoGroupText,
          row.infoGroupUrl,
          row.infoGroupUrlText,
          row.infoGroupOpenDataLink,
          row.infoGroupOwner,
        ].some((value) => value !== "")
      ) {
        groupSettingRows.push(row);
      }
    }
    const seenLayers = new Set();
    const layerOrder = [];
    for (const { mapName, groupId, layerId, ref } of layerPlacements) {
      if (mapName !== map.name) continue;
      if (!layerOrder.includes(layerId)) layerOrder.push(layerId);
      const key = `${groupId}|${layerId}`;
      if (seenLayers.has(key)) continue;
      seenLayers.add(key);
      const visibleAtStart = Boolean(ref.visibleAtStart);
      const infobox = typeof ref.infobox === "string" ? ref.infobox : "";
      if (!visibleAtStart && !infobox) continue;
      layerSettingRows.push({
        mapName: map.name,
        groupId,
        displayLayerId: layerId,
        visibleAtStart,
        options: infobox ? { definition: infobox } : {},
      });
    }

    // Draw order, top first: the highest drawOrder on top.
    const drawOrder = drawOrderByMap.get(map.name) ?? new Map();
    layerOrder
      .map((layerId, position) => ({ layerId, position }))
      .sort(
        (a, b) =>
          (drawOrder.get(b.layerId) ?? 0) - (drawOrder.get(a.layerId) ?? 0) ||
          a.position - b.position
      )
      .forEach(({ layerId }, index) =>
        drawOrderRows.push({ mapName: map.name, displayLayerId: layerId, index })
      );
  }

  if (groupRows.length > 0) await prisma.groupItem.createMany({ data: groupRows });
  if (treeRows.length > 0) await prisma.mapTreeItem.createMany({ data: treeRows });
  if (exceptionRows.length > 0) {
    await prisma.mapGroupException.createMany({ data: exceptionRows });
  }
  if (groupSettingRows.length > 0) {
    await prisma.mapGroupSetting.createMany({ data: groupSettingRows });
  }
  if (layerSettingRows.length > 0) {
    await prisma.mapLayerSetting.createMany({ data: layerSettingRows });
  }
  if (drawOrderRows.length > 0) {
    await prisma.mapDrawOrderItem.createMany({ data: drawOrderRows });
  }

  // From here on the trees are the maps' content: the layerswitcher tools
  // keep their own settings, without a copy of the groups and baselayers.
  for (const map of maps) {
    const tool = map.tools[0]?.tool;
    if (!tool?.options || typeof tool.options !== "object") continue;
    const options = { ...tool.options };
    delete options.groups;
    delete options.baselayers;
    // The map's showInMapSelector and title took their place.
    delete options.dropdownThemeMaps;
    delete options.themeMapHeaderCaption;
    await prisma.toolInstance.update({ where: { id: tool.id }, data: { options } });
  }

  // Background layers.
  for (const { mapId, layerId, options } of background) {
    const placement = layerInstancePlacementFromOptions(options);
    await prisma.layerInstance.create({
      data: {
        displayLayerId: layerId,
        mapId,
        usage: "BACKGROUND",
        zIndex: placement.zIndex,
        visibleAtStart: placement.visibleAtStart,
        options: placement.options,
      },
    });
  }

  console.log(
    `Layer trees: ${groups.size} group(s) with ${groupRows.length} item(s), ${treeRows.length} map tree item(s), ${exceptionRows.length} layer(s) or group(s) put in a group on one map only, settings for ${groupSettingRows.length} group(s) and ${layerSettingRows.length} layer(s), ${drawOrderRows.length} draw order row(s), ${background.length} background layer(s).`
  );
}

/**
 * Converts a title string to a URL-safe lowercase slug.
 * Mirrors the logic in server/apis/v3/utils/slugify.ts.
 */
function slugify(title) {
  const base = title
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-");
  return base || "item";
}

function uniqueSlug(base, existingSet) {
  if (!existingSet.has(base)) return base;
  let n = 2;
  while (existingSet.has(`${base}-${n}`)) n++;
  return `${base}-${n}`;
}

/**
 * Seeds DocumentFolder + Document rows from legacy App_Data/documents/*.json files.
 * Legacy documents can be at root level or inside a single subfolder level.
 * Since documents now require a folder, root-level docs are placed in a
 * default "General" folder for each documenthandler tool.
 * Documents are now owned by a DocumentHandler Tool instance (toolId), not a map.
 */
async function seedDocuments() {
  const docsDir = path.join(process.cwd(), "App_Data", "documents");

  let entries;
  try {
    entries = await fs.promises.readdir(docsDir, { withFileTypes: true });
  } catch {
    console.log("No App_Data/documents directory found — skipping document seed.");
    return;
  }

  // Collect all documenthandler tools from the DB, keyed by their map(s).
  // We resolve a tool for each document by the doc's optional "map" field,
  // then fall back to the first documenthandler tool found.
  const dhTools = await prisma.toolInstance.findMany({
    where: { type: "documenthandler", deletedAt: null },
    include: { maps: { select: { mapName: true } } },
  });

  if (dhTools.length === 0) {
    console.log("No documenthandler tools in DB — skipping document seed.");
    return;
  }

  // Build a lookup: mapName -> first documenthandler toolId for that map
  const toolByMapName = new Map();
  for (const tool of dhTools) {
    for (const tom of tool.maps) {
      if (!toolByMapName.has(tom.mapName)) {
        toolByMapName.set(tom.mapName, tool.id);
      }
    }
  }
  const firstToolId = dhTools[0].id;

  // Helper: determine which tool to assign a document to.
  // Use the doc's "map" field to find the map's documenthandler tool; fallback to the first tool.
  function resolveToolId(docMapField) {
    if (docMapField && toolByMapName.has(docMapField)) return toolByMapName.get(docMapField);
    return firstToolId;
  }

  // We'll track slugs per (toolId, folderId) to ensure uniqueness
  const folderSlugsByTool = new Map(); // toolId -> Set<slug>
  const docSlugsByFolder = new Map(); // folderId -> Set<slug>

  // Helper: get or create a folder for a tool
  async function getOrCreateFolder(toolId, folderTitle) {
    if (!folderSlugsByTool.has(toolId)) {
      folderSlugsByTool.set(toolId, new Set());
    }
    const existingSlugs = folderSlugsByTool.get(toolId);
    const folderSlug = uniqueSlug(slugify(folderTitle), existingSlugs);
    existingSlugs.add(folderSlug);

    const folder = await prisma.documentFolder.upsert({
      where: {
        toolInstanceId_name: { toolInstanceId: toolId, name: folderSlug },
      },
      update: {},
      create: {
        name: folderSlug,
        title: folderTitle,
        toolInstanceId: toolId,
        createdDate: new Date(),
        lastSavedDate: new Date(),
      },
    });
    console.log(`  → Folder "${folderTitle}" (${folderSlug}) in tool #${toolId}`);
    docSlugsByFolder.set(folder.id, new Set());
    return folder;
  }

  // Helper: create a document inside a folder
  async function createDocument(toolId, folderId, docTitle, content) {
    if (!docSlugsByFolder.has(folderId)) {
      docSlugsByFolder.set(folderId, new Set());
    }
    const existingSlugs = docSlugsByFolder.get(folderId);
    const docSlug = uniqueSlug(slugify(docTitle), existingSlugs);
    existingSlugs.add(docSlug);

    await prisma.document.create({
      data: {
        name: docSlug,
        title: docTitle,
        content,
        toolInstanceId: toolId,
        folderId,
        createdDate: new Date(),
        lastSavedDate: new Date(),
      },
    });
  }

  let totalDocs = 0;

  // Process root-level .json files (root documents → "General" folder)
  const rootJsonFiles = entries.filter(
    (e) => e.isFile() && e.name.endsWith(".json")
  );

  if (rootJsonFiles.length > 0) {
    // Group root docs by their resolved toolId so each tool gets one "General" folder
    const rootDocsByTool = new Map();
    for (const entry of rootJsonFiles) {
      const filePath = path.join(docsDir, entry.name);
      const text = await fs.promises.readFile(filePath, "utf-8");
      let doc;
      try {
        doc = JSON.parse(text);
      } catch {
        console.warn(`  Skipping invalid JSON: ${entry.name}`);
        continue;
      }
      const toolId = resolveToolId(doc.map);
      if (!rootDocsByTool.has(toolId)) rootDocsByTool.set(toolId, []);
      rootDocsByTool.get(toolId).push({ entry, doc });
    }

    for (const [toolId, items] of rootDocsByTool) {
      const generalFolder = await getOrCreateFolder(toolId, "General");
      for (const { entry, doc } of items) {
        const docTitle = doc.title || entry.name.replace(".json", "");
        const content = { chapters: doc.chapters ?? [] };
        await createDocument(toolId, generalFolder.id, docTitle, content);
        console.log(`    • "${docTitle}" → General`);
        totalDocs++;
      }
    }
  }

  // Process subdirectory-level documents (folder name = subdirectory name)
  const subDirs = entries.filter((e) => e.isDirectory());
  for (const subDir of subDirs) {
    const subDirPath = path.join(docsDir, subDir.name);
    const subEntries = await fs.promises.readdir(subDirPath, {
      withFileTypes: true,
    });
    const subJsonFiles = subEntries.filter(
      (e) => e.isFile() && e.name.endsWith(".json")
    );
    if (subJsonFiles.length === 0) continue;

    // Group by tool
    const docsByTool = new Map();
    for (const entry of subJsonFiles) {
      const filePath = path.join(subDirPath, entry.name);
      const text = await fs.promises.readFile(filePath, "utf-8");
      let doc;
      try {
        doc = JSON.parse(text);
      } catch {
        console.warn(`  Skipping invalid JSON: ${subDir.name}/${entry.name}`);
        continue;
      }
      const toolId = resolveToolId(doc.map);
      if (!docsByTool.has(toolId)) docsByTool.set(toolId, []);
      docsByTool.get(toolId).push({ entry, doc });
    }

    for (const [toolId, items] of docsByTool) {
      const folder = await getOrCreateFolder(toolId, subDir.name);
      for (const { entry, doc } of items) {
        const docTitle = doc.title || entry.name.replace(".json", "");
        const content = { chapters: doc.chapters ?? [] };
        await createDocument(toolId, folder.id, docTitle, content);
        console.log(`    • "${docTitle}" → ${subDir.name}`);
        totalDocs++;
      }
    }
  }

  if (totalDocs > 0) {
    console.log(`Seeded ${totalDocs} document(s) from App_Data/documents/`);
  } else {
    console.log("No legacy documents found to seed.");
  }
}

async function createToolTypes() {
  const created = await prisma.toolType.createMany({
    data: KNOWN_TOOL_TYPES,
    skipDuplicates: true,
  });
  console.log(`Created ${created.count} tool types`);
}

function remapLayerIdInLayerswitcherOptions(options, idMap) {
  if (!options || typeof options !== "object") {
    return options;
  }

  const remapLayerRef = (layer) => {
    if (!layer || typeof layer !== "object") {
      return layer;
    }
    const nextId = idMap.get(layer.id);
    return nextId ? { ...layer, id: nextId } : layer;
  };

  const remapGroup = (group) => {
    if (!group || typeof group !== "object") {
      return group;
    }
    return {
      ...group,
      layers: Array.isArray(group.layers)
        ? group.layers.map(remapLayerRef)
        : group.layers,
      groups: Array.isArray(group.groups)
        ? group.groups.map(remapGroup)
        : group.groups,
    };
  };

  const next = { ...options };

  if (Array.isArray(next.groups)) {
    next.groups = next.groups.map(remapGroup);
  }

  if (Array.isArray(next.baselayers)) {
    next.baselayers = next.baselayers.map(remapLayerRef);
  }

  if (Array.isArray(next.quickAccessPresets)) {
    next.quickAccessPresets = next.quickAccessPresets.map((preset) => {
      if (!preset || typeof preset !== "object") {
        return preset;
      }
      return {
        ...preset,
        layers: Array.isArray(preset.layers)
          ? preset.layers.map(remapLayerRef)
          : preset.layers,
      };
    });
  }

  return next;
}

/**
 * Assign sequential drawOrder indexes on layerswitcher Tool.options groups
 * layers (bottom of list = 1, top = N), in the order of the map file's
 * drawOrder (highest on top); layers with the same drawOrder (such as the
 * default 1000) alphabetically by DisplayLayer name.
 * Runs after id remapping and before the layer trees are populated, which
 * take each map's draw order from these values.
 */
async function assignLayerswitcherDrawOrderIndexes() {
  const displayLayers = await prisma.displayLayer.findMany({
    select: { id: true, name: true },
  });
  const nameById = new Map(displayLayers.map((layer) => [layer.id, layer.name]));

  const tools = await prisma.toolInstance.findMany({
    where: { type: "layerswitcher" },
    select: { id: true, options: true },
  });

  let updated = 0;

  for (const tool of tools) {
    if (
      !tool.options ||
      typeof tool.options !== "object" ||
      Array.isArray(tool.options)
    ) {
      continue;
    }

    const options = tool.options;
    if (!Array.isArray(options.groups)) {
      continue;
    }

    const layerIds = [];
    const sourceOrderById = new Map();
    const collect = (groups) => {
      for (const group of groups || []) {
        for (const layer of group.layers || []) {
          const id = layer?.id;
          if (id == null || id === "" || sourceOrderById.has(String(id))) {
            continue;
          }
          const drawOrder = Number(layer.drawOrder);
          sourceOrderById.set(
            String(id),
            Number.isFinite(drawOrder) ? drawOrder : 0
          );
          layerIds.push(String(id));
        }
        collect(group.groups);
      }
    };
    collect(options.groups);

    if (layerIds.length === 0) {
      continue;
    }

    layerIds.sort((a, b) => {
      const byDrawOrder = sourceOrderById.get(b) - sourceOrderById.get(a);
      if (byDrawOrder !== 0) return byDrawOrder;
      const nameA = nameById.get(a) ?? a;
      const nameB = nameById.get(b) ?? b;
      return nameA.localeCompare(nameB, undefined, { sensitivity: "base" });
    });

    // Top of the list = highest drawOrder; bottom = 1.
    const total = layerIds.length;
    const drawOrderById = new Map(
      layerIds.map((id, index) => [id, total - index]),
    );

    const applyDrawOrders = (groups) =>
      (groups || []).map((group) => ({
        ...group,
        layers: (group.layers || []).map((layer) => {
          const id = layer?.id != null ? String(layer.id) : null;
          if (id == null || !drawOrderById.has(id)) {
            return layer;
          }
          return {
            ...layer,
            drawOrder: drawOrderById.get(id),
          };
        }),
        groups: applyDrawOrders(group.groups),
      }));

    await prisma.toolInstance.update({
      where: { id: tool.id },
      data: {
        options: {
          ...options,
          groups: applyDrawOrders(options.groups),
        },
      },
    });
    updated += 1;
  }

  if (updated > 0) {
    console.log(
      `Assigned alphabetic drawOrder indexes (bottom = 1) on ${updated} layerswitcher Tool.options`,
    );
  }
}

/**
 * After DisplayLayer rows exist, rewrite layerswitcher Tool.options so layer
 * ids match Prisma DisplayLayer ids (catalog / Kartlager lookups).
 */
async function remapLayerswitcherToolOptionsLayerIds() {
  const tools = await prisma.toolInstance.findMany({
    where: { type: "layerswitcher" },
    select: { id: true, options: true },
  });

  let updated = 0;
  for (const tool of tools) {
    const remapped = remapLayerIdInLayerswitcherOptions(
      tool.options,
      jsonToDisplayLayerId
    );
    await prisma.toolInstance.update({
      where: { id: tool.id },
      data: { options: remapped },
    });
    updated += 1;
  }

  if (updated > 0) {
    console.log(
      `Remapped layer ids in ${updated} layerswitcher Tool.options to DisplayLayer ids`
    );
  }
}

/**
 * Tool options other than the layerswitcher's that name layers by their
 * layers.json id, and which kind of layer each names. The admin stores the
 * new id of that kind of layer in them, and the client gets these ids. The
 * search and editing ones decide a map's search and editing layers, see
 * TOOL_LAYER_REFS in server/apis/v3/utils/tool-layer-refs.ts.
 */
const TOOL_OPTION_LAYER_REFS = {
  search: { layers: "search", selectedSources: "display" },
  layercomparer: { chosenLayers: "display" },
  edit: { activeServices: "editing" },
  attributeeditor: { activeServices: "editing" },
  collector: { serviceId: "editing" },
  timeslider: { layers: "display" },
};

const LAYER_ID_MAPS = {
  display: jsonToDisplayLayerId,
  search: jsonToSearchLayerId,
  editing: jsonToEditingLayerId,
};

/**
 * The options with the layers.json ids in TOOL_OPTION_LAYER_REFS replaced by
 * the new ids. A reference is an id or an object with it as `id`, alone or in
 * a list. Ids that name no layer of that kind are kept, and reported.
 */
function remapLayerIdsInToolOptions(type, options, unknownIds) {
  const refs = TOOL_OPTION_LAYER_REFS[type];
  if (!refs || !options || typeof options !== "object") {
    return options;
  }

  const next = { ...options };
  for (const [key, kind] of Object.entries(refs)) {
    const idMap = LAYER_ID_MAPS[kind];
    const remapId = (id) => {
      const nextId = idMap.get(id) ?? idMap.get(String(id));
      if (nextId === undefined) unknownIds.add(`${type}.${key}: ${id}`);
      return nextId ?? id;
    };
    const remapRef = (ref) => {
      if (typeof ref === "string" || typeof ref === "number") {
        return remapId(ref);
      }
      if (ref && typeof ref === "object" && ref.id != null) {
        return { ...ref, id: remapId(ref.id) };
      }
      return ref;
    };

    if (Array.isArray(next[key])) {
      next[key] = next[key].map(remapRef);
    } else if (next[key] != null && next[key] !== "") {
      next[key] = remapRef(next[key]);
    }
  }
  return next;
}

/**
 * After the layers exist, rewrite the layer ids in the options of the tools
 * in TOOL_OPTION_LAYER_REFS, as remapLayerswitcherToolOptionsLayerIds does
 * for the layerswitcher.
 */
async function remapToolOptionsLayerIds() {
  const tools = await prisma.toolInstance.findMany({
    where: { type: { in: Object.keys(TOOL_OPTION_LAYER_REFS) } },
    select: { id: true, type: true, options: true },
  });

  const unknownIds = new Set();
  for (const tool of tools) {
    await prisma.toolInstance.update({
      where: { id: tool.id },
      data: {
        options: remapLayerIdsInToolOptions(
          tool.type,
          tool.options,
          unknownIds
        ),
      },
    });
  }

  if (tools.length > 0) {
    console.log(
      `Remapped layer ids in the options of ${tools.length} tool(s): ${tools
        .map((tool) => tool.type)
        .join(", ")}`
    );
  }
  if (unknownIds.size > 0) {
    console.warn(
      `Tool options name layers that layers.json doesn't have, kept as they are:\n  ${[
        ...unknownIds,
      ].join("\n  ")}`
    );
  }
}

/**
 * Gives the instances of a tool type that has more than one an internal name
 * from the maps they are on, e.g. "search (map_1, map_2)", for the admin.
 */
async function nameToolInstances() {
  const countByType = new Map();
  for (const { type } of seededToolMaps.values()) {
    countByType.set(type, (countByType.get(type) ?? 0) + 1);
  }
  for (const [id, { type, maps }] of seededToolMaps) {
    if (countByType.get(type) < 2) continue;
    await prisma.toolInstance.update({
      where: { id },
      data: { internalName: `${type} (${maps.join(", ")})` },
    });
  }
  const shared = [...countByType].filter(([, count]) => count > 1);
  if (shared.length > 0) {
    console.log(
      `Tool types with more than one instance (other options on other maps): ${shared
        .map(([type, count]) => `${type} ×${count}`)
        .join(", ")}`
    );
  }
}

async function main() {
  // The known plugin types — Tool instances reference these via FK.
  await createToolTypes();
  // Get all available map-config files...
  const mapConfigs = await getAvailableMaps();
  // ... and add the map configurations to the database.
  for (const mapConfig of mapConfigs) {
    await readMapConfigAndPopulateMap(mapConfig);
  }
  // Tell apart the instances of one tool type by the maps they are on.
  await nameToolInstances();
  // Get all layers from layers.json and insert them into the layer tables.
  await readAndPopulateLayers();
  // Rewrite layerswitcher Tool.options layer ids to Prisma DisplayLayer ids
  // before building the layer trees from those options.
  await remapLayerswitcherToolOptionsLayerIds();
  // The same for the other tools whose options name layers (search,
  // layercomparer, edit …).
  await remapToolOptionsLayerIds();
  // Assign sequential drawOrder (bottom = 1, alphabetic) on groups[].layers[];
  // each map's draw order (Ritordning) is taken from it.
  await assignLayerswitcherDrawOrderIndexes();
  // Finally the layer trees — the groups and their content, each map's tree
  // with its settings and draw order, and its background layers — read from
  // each map's layerswitcher config and kept apart from the tool from here on.
  await populateLayerTrees();

  // Seed documents from App_Data/documents/ into DocumentFolder + Document tables.
  await seedDocuments();
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error(e);
    process.exitCode = 1;
    await prisma.$disconnect();
  });
