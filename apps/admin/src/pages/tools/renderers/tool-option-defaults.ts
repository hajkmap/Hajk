// Matches AnchorView.jsx's own fallbacks. Used as the isDirty baseline in settings.tsx.
export const anchorDefaults: Record<string, unknown> = {
  visibleAtStart: false,
  allowCreatingCleanUrls: true,
  instruction: "",
};

// The client's own fallbacks. Window placement and size are set per map.
export const attributeeditorDefaults: Record<string, unknown> = {
  visibleAtStart: false,
  title: "Attributredigerare",
  description: "Redigera attribut för WFS-lager",
  zoomLevel: 6,
  activeServices: [],
};

// Used as the isDirty baseline in settings.tsx.
export const bookmarksDefaults: Record<string, unknown> = {
  visibleAtStart: false,
  instruction: "",
};

// Used as the isDirty baseline in settings.tsx. Client BufferModel.js takes
// only {map, localObserver} — no options at all. The legacy varbergVer/
// geoserverUrl/notFeatureLayers/geoserverNameToCategoryName fields are dead:
// buffering is computed entirely client-side now, no geoserver round-trip.
export const bufferDefaults: Record<string, unknown> = {
  visibleAtStart: false,
  instruction: "",
};

// Used as the isDirty baseline in settings.tsx. Matches CoordinatesModel.js's
// own fallbacks (client MapClickModel is not involved here).
export const coordinatesDefaults: Record<string, unknown> = {
  visibleAtStart: false,
  instruction: "",
  thousandSeparator: false,
  showFieldsOnStart: false,
  src: "marker.png",
  anchor: [0.5, 1],
  scale: 0.15,
  transformations: [],
};

// CoordinatesModel.js's own fallback for a transformation that has none.
const coordinatesTransformationDefaults: Record<string, unknown> = {
  precision: 3,
};

// Command palette opens from the keyboard. target and index are not a placement.
export const commandpaletteDefaults: Record<string, unknown> = {};

// Matches the legacy feedback tool options. Window placement is per map.
export const feedbackDefaults: Record<string, unknown> = {
  visibleAtStart: false,
  visibleAtStartMobile: false,
  title: "Tyck till",
  description: "Skicka synpunkter till oss",
  instructionText:
    "Har du synpunkter på kartan eller dess innehåll? Skriv dem här.",
  thankYouText: "Tack för din återkoppling!",
  maxLength: 2000,
};

// Matches FloodSimulator DEFAULT_OPTIONS. Empty optional fields stay unset.
export const floodsimulatorDefaults: Record<string, unknown> = {
  visibleAtStart: false,
  title: "Översvämning",
  description: "Simulera en stigande vattennivå",
  elevationUrl: "",
  elevationEncoding: "terrarium",
  crossOrigin: "anonymous",
  tileSize: 256,
  minZoom: 0,
  maxZoom: 15,
  attributions: "",
  minLevel: 0,
  maxLevel: 10,
  levelStep: 0.01,
  defaultLevel: 1,
  animationDurationMs: 8000,
  showElevationReadout: true,
  minElevation: -100,
  maxElevation: 100,
  waterColor: "#86cbf9",
  deepWaterColor: "#283d4b",
  depthColors: [],
  layerOpacity: 0.6,
  enableDepthShading: false,
  interpolate: true,
  smoothDepthColors: true,
  maxShadingDepth: 5,
  maxResolutionSlack: 1,
  elevationExtent: null,
  elevationTileGrid: null,
  terrainZoomByMapZoom: null,
  hideAtMinZoom: null,
  minMapZoom: null,
  maxResolution: null,
};

// ExternalLinks isn't a BaseWindowPlugin (client controls/ExternalLinks.jsx)
// — no window placement, instruction tooltip, or visibleAtStart to configure.
export const externalLinksDefaults: Record<string, unknown> = {
  title: "Öppna koordinat i extern applikation", // client ExternalLinks.jsx:34 fallback
  list: [],
};

// Used as the isDirty baseline in settings.tsx. drawFillColor/drawStrokeColor
// are plain CSS rgba() strings (MapViewModel.js), not {r,g,b,a} objects like
// print/infoclick use. title/description are hardcoded in FmeServer.jsx's
// `custom` prop, so — like streetview — they're not exposed here.
export const fmeserverDefaults: Record<string, unknown> = {
  visibleAtStart: false,
  instruction: "",
  drawFillColor: "rgba(255,255,255,0.07)",
  drawStrokeColor: "rgba(74,74,74,0.5)",
  groupDisplayName: "Grupp",
  productGroups: [],
  products: [],
};

// Matches the client's own fallbacks (FeaturePropsParsing.jsx, MapClickModel.js,
// customComponentsForReactMarkdown.jsx). Used as the isDirty baseline in settings.tsx.
export const infoclickDefaults: Record<string, unknown> = {
  title: "",
  description: "",
  instruction: "",
  visibleAtStart: false,
  allowDangerousHtml: true,
  useNewInfoclick: false,
  useNewPlaceholderMatching: false,
  useLevel1FeatureHighlight: false,
  transformLinkUri: true,
  linksColor: "primary",
  linksUnderline: "always",
  src: "",
  anchor: [0.5, 1],
  scale: 0.15,
  strokeWidth: 4,
  strokeColor: { r: 200, g: 0, b: 0, a: 0.7 },
  fillColor: { r: 255, g: 0, b: 0, a: 0.1 },
};

// Matches Information.jsx's own fallback for `title`. Used as the isDirty baseline in settings.tsx.
export const informationDefaults: Record<string, unknown> = {
  visibleAtStart: false,
  showInfoOnce: false,
  title: "Om kartan",
  headerText: "Om kartan",
  text: "Information om kartan",
  buttonText: "Stäng",
};

// Used as the isDirty baseline in settings.tsx.
export const layerswitcherDefaults: Record<string, unknown> = {
  title: "",
  description: "",
  visibleAtStart: false,
  visibleAtStartMobile: false,
  showBreadcrumbs: false,
  showDrawOrderView: false,
  showFilter: false,
  showQuickAccess: false,
  legendForceTransparency: false,
  legendTryHiDPI: false,
  enableTransparencySlider: true,
  cqlFilterVisible: false,
  enableSystemLayersSwitch: false,
  lockDrawOrderBaselayer: false,
  drawOrderViewInfoText: "",
  enableQuickAccessPresets: false,
  quickAccessTopicsInfoText: "",
  enableUserQuickAccessFavorites: false,
  userQuickAccessFavoritesInfoText: "",
  dropdownThemeMaps: false,
  themeMapHeaderCaption: "",
  minMaxZoomAlertOnToggleOnly: false,
  backgroundSwitcherBlack: true,
  backgroundSwitcherWhite: true,
  enableOSM: false,
  OSMVisibleAtStart: false,
  renderSpecialBackgroundsAtBottom: false,
  instruction: "",
};

// Used as the isDirty baseline in settings.tsx.
export const locationDefaults: Record<string, unknown> = {
  visibleAtStart: false,
};

// Used as the isDirty baseline in settings.tsx.
export const measurerDefaults: Record<string, unknown> = {
  visibleAtStart: false,
};

// Preset isn't a BaseWindowPlugin (client PresetLinks.jsx) — no window
// placement, instruction tooltip, or visibleAtStart to configure.
export const presetDefaults: Record<string, unknown> = {
  title: "Snabbval", // client PresetLinks.jsx:38 `this.options.title || "Snabbval"`
  presetList: [],
};

// Matches PrintView.jsx's own fallbacks. Note includeNorthArrow is `false`
// here, not `true` like old legacy admin — the client changed since then.
// Used as the isDirty baseline in settings.tsx.
export const printDefaults: Record<string, unknown> = {
  visibleAtStart: false,
  useCustomTileLoaders: true,
  maxTileSize: 4096,
  instruction: "",
  copyright: "",
  disclaimer: "",
  date: "",
  scales: "",
  scaleMeters: "",
  dpis: "",
  paperFormats: "",
  logo: "",
  northArrow: "",
  logoMaxWidth: 40,
  northArrowMaxWidth: 10,
  includeLogo: true,
  includeNorthArrow: false,
  includeScaleBar: true,
  includeQrCode: false,
  includeImageBorder: false,
  allowLegendsInPdfOutput: false,
  generateLegendsByDefault: false,
  useMargin: false,
  useTextIconsInMargin: false,
  textFontSize: 8,
  textFontWeight: "normal",
  logoPlacement: "topRight",
  northArrowPlacement: "topLeft",
  scaleBarPlacement: "bottomLeft",
  qrCodePlacement: "topRight",
  mapTextColor: "#000000",
};

// Used as the isDirty baseline in settings.tsx.
export const routingDefaults: Record<string, unknown> = {
  visibleAtStart: false,
  instruction: "",
  apiKey: "",
};

// Used as the isDirty baseline in settings.tsx.
export const searchDefaults: Record<string, unknown> = {
  searchInfoText: "",
  maxHitsPerDataset: 1000,
  autoSearchDelay: 500,
  showInfoWhenExceeded: false,
  disableAutocomplete: false,
  disableAutoCombinations: false,
  wildcardBeforeSearch: false,
  autofocusSearch: false,
  enablePolygonSearch: true,
  enableRadiusSearch: true,
  enableAreaSearch: true,
  searchWithinView: false,
  searchVisibleLayers: true,
  wildcardBefore: true,
  wildcardAfter: true,
  caseSensitive: true,
  requireFullObject: true,
  showResultLabel: true,
  preSelected: true,
  autoShowAllResultsOnMap: false,
  allowResultFiltering: false,
  allowResultSorting: false,
  allowQuickClearSelection: false,
  allowDownloadResults: false,
  showPreviewOnHover: false,
  collectSelectedResults: false,
  showPrevNextButtons: false,
  maxZoomLevel: -1,
  hitIcon: "",
  iconDisplacementX: 0,
  iconDisplacementY: 0,
  iconScale: 1,
  strokeColor: "",
  strokeOpacity: "",
  standardResultsMarkedFillColor: "",
  standardResultsMarkedFrameColor: "",
  markedResultsTextFillColor: "",
  markedResultsTextFrameColor: "",
  markedResultsMarkedFillColor: "",
  markedResultsMarkedFrameColor: "",
  activeResultTextFillColor: "",
  activeResultTextFrameColor: "",
  activeResultMarkedFillColor: "",
  activeResultMarkedFrameColor: "",
};

// Matches Sketch.jsx's own fallback. Used as the isDirty baseline in settings.tsx.
export const sketchDefaults: Record<string, unknown> = {
  visibleAtStart: false,
  instruction: "",
};

// Used as the isDirty baseline in settings.tsx.
export const streetviewDefaults: Record<string, unknown> = {
  visibleAtStart: false,
  instruction: "",
  apiKey: "",
};

export const dummyDefaults: Record<string, unknown> = {
  visibleAtStart: false,
};

export const layercomparerDefaults: Record<string, unknown> = {
  visibleAtStart: false,
  instruction: "",
  showNonBaseLayersInSelect: false,
  selectChosenLayers: false,
  chosenLayers: [],
  startCompareMode: "sideBySide",
};

export const editDefaults: Record<string, unknown> = {
  visibleAtStart: false,
  instruction: "",
  activeServices: [],
};

export const timesliderDefaults: Record<string, unknown> = {
  visibleAtStart: false,
  instruction: "",
  title: "Tidslinje",
  layers: [],
  defaultResolution: "years",
};

export const collectorDefaults: Record<string, unknown> = {
  visibleAtStart: false,
  url: "",
  title: "Tyck till",
  abstract: "Vi vill veta vad du tycker!",
  headerText: "",
  showThankYou: true,
  thankYou: "",
  collectAgain: false,
  wkt: false,
  serviceId: "",
  featureType: "",
  featureNS: "",
  form: [],
};

// Matches the client DocumentHandler fallbacks. menuConfig must exist — the
// client reads options.menuConfig.menu without a guard.
export const documenthandlerDefaults: Record<string, unknown> = {
  drawerButtonTitle: "Meny",
  drawerTitle: "Översiktsplan",
  drawerButtonIcon: "",
  documentOnStart: "",
  customThemeUrl: "",
  showScrollButtonLimit: 400,
  searchImplemented: false,
  enablePrint: false,
  consolidateDocumentLoading: false,
  closePanelOnMapLinkOpen: false,
  displayLoadingOnMapLinkOpen: false,
  resizingEnabled: false,
  draggingEnabled: false,
  menuConfig: { menu: [] },
  pdfLinks: [],
  // Unset means "on" in the client (DocumentViewer.jsx), so the baseline is true.
  tableOfContents: {
    active: true,
    expanded: true,
    title: "Innehållsförteckning",
    printMode: "none",
    chapterLevelsToShow: 100,
    chapterLevelsToShowForPrint: 100,
  },
  defaultDocumentColorSettings: {
    textAreaBackgroundColor: "",
    textAreaDividerColor: "",
  },
};

// Per-type option defaults, used by settings.tsx as the isDirty baseline.
const toolOptionDefaults: Record<string, Record<string, unknown>> = {
  documenthandler: documenthandlerDefaults,
  print: printDefaults,
  infoclick: infoclickDefaults,
  anchor: anchorDefaults,
  sketch: sketchDefaults,
  measurer: measurerDefaults,
  streetview: streetviewDefaults,
  search: searchDefaults,
  layerswitcher: layerswitcherDefaults,
  location: locationDefaults,
  bookmarks: bookmarksDefaults,
  routing: routingDefaults,
  information: informationDefaults,
  preset: presetDefaults,
  coordinates: coordinatesDefaults,
  buffer: bufferDefaults,
  fmeserver: fmeserverDefaults,
  externalLinks: externalLinksDefaults,
  commandpalette: commandpaletteDefaults,
  feedback: feedbackDefaults,
  floodsimulator: floodsimulatorDefaults,
  attributeeditor: attributeeditorDefaults,
  dummy: dummyDefaults,
  layercomparer: layercomparerDefaults,
  edit: editDefaults,
  timeslider: timesliderDefaults,
  collector: collectorDefaults,
};

// Per-type defaults for each row of a list option.
const toolOptionRowDefaults: Record<
  string,
  Record<string, Record<string, unknown>>
> = {
  coordinates: { transformations: coordinatesTransformationDefaults },
};

export const getToolOptionDefaults = (
  type: string | undefined,
): Record<string, unknown> =>
  (type ? toolOptionDefaults[type] : undefined) ?? {};

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * Saved options on top of the type's defaults. Nested option objects (e.g.
 * documenthandler's tableOfContents) are merged one level deep, so a saved
 * object missing some keys still gets a concrete isDirty baseline for them.
 * The rows of a list option get their row defaults the same way. Every tool
 * has the title field (ToolNameField), so the title always has a baseline.
 */
export const withToolOptionDefaults = (
  type: string | undefined,
  options: Record<string, unknown> | undefined,
): Record<string, unknown> => {
  const defaults = getToolOptionDefaults(type);
  const merged: Record<string, unknown> = {
    title: "",
    ...defaults,
    ...options,
  };
  for (const [key, value] of Object.entries(defaults)) {
    const saved = options?.[key];
    if (isPlainObject(value) && isPlainObject(saved)) {
      merged[key] = { ...value, ...saved };
    }
  }
  const rowDefaults = (type ? toolOptionRowDefaults[type] : undefined) ?? {};
  for (const [key, value] of Object.entries(rowDefaults)) {
    const rows = merged[key];
    if (Array.isArray(rows)) {
      merged[key] = rows.map((row: unknown) =>
        isPlainObject(row) ? { ...value, ...row } : row,
      );
    }
  }
  return merged;
};
