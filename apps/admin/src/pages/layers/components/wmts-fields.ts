import { crsCode } from "../../../api/services/capabilities";

export interface WmtsHighDpiFormRow {
  minPixelRatio: string;
  matrixSet: string;
  origins: string;
  resolutions: string;
  matrixIds: string;
  sizes: string;
  tileSize: string;
  dimensions: string;
}

export interface WmtsFormValues {
  layer: string;
  url: string;
  matrixSet: string;
  style: string;
  requestEncoding: string;
  imageFormat: string;
  dimensions: string;
  projection: string;
  origins: string;
  resolutions: string;
  matrixIds: string;
  sizes: string;
  tileSize: string;
  crossOrigin: string;
  rotateMap: string;
  highDpiVariants: WmtsHighDpiFormRow[];
}

export interface WmtsResource {
  format: string;
  template: string;
}

export interface WmtsStyleOption {
  id: string;
  isDefault: boolean;
  legendUrl: string;
}

export interface WmtsDimension {
  id: string;
  defaultValue: string;
  values: string[];
}

export interface WmtsMatrixLimit {
  maxTileCol: number;
  maxTileRow: number;
}

export interface WmtsTileMatrix {
  id: string;
  scaleDenominator: string;
  topLeftCorner: string;
  tileWidth: string;
  tileHeight: string;
  matrixWidth: string;
  matrixHeight: string;
}

export interface WmtsMatrixSet {
  id: string;
  supportedCrs: string;
  matrices: WmtsTileMatrix[];
}

export interface WmtsLayerInfo {
  id: string;
  title: string;
  abstract: string;
  matrixSets: string[];
  limits: Record<string, Record<string, WmtsMatrixLimit>>;
  resources: WmtsResource[];
  styles: WmtsStyleOption[];
  dimensions: WmtsDimension[];
}

export interface WmtsCapabilities {
  getTileBaseUrl: string;
  allowedGetTileEncodings: string[];
  providerName: string;
  accessConstraints: string;
  layers: WmtsLayerInfo[];
  matrixSets: WmtsMatrixSet[];
}

export interface WmtsMatrixGeometry {
  projection: string;
  origins: string;
  resolutions: string;
  matrixIds: string;
  sizes: string;
  tileSize: string;
}

export interface WmtsHighDpiCandidate {
  matrixSet: string;
  minPixelRatio: number;
}

export type WmtsUrlWarning = "" | "kvp" | "template";

export type WmtsFormIssue =
  | "layer"
  | "url"
  | "matrixSet"
  | "imageFormat"
  | "origins"
  | "resolutions"
  | "matrixIds"
  | "highDpiVariants";

const FALLBACK_STYLE: WmtsStyleOption = {
  id: "default",
  isDefault: true,
  legendUrl: "",
};

export function emptyHighDpiRow(dimensions = ""): WmtsHighDpiFormRow {
  return {
    minPixelRatio: "",
    matrixSet: "",
    origins: "",
    resolutions: "",
    matrixIds: "",
    sizes: "",
    tileSize: "",
    dimensions,
  };
}

export function emptyWmtsForm(
  fallback?: { layer?: string; style?: string },
): WmtsFormValues {
  return {
    layer: fallback?.layer ?? "",
    url: "",
    matrixSet: "",
    style: fallback?.style ?? "",
    requestEncoding: "REST",
    imageFormat: "",
    dimensions: "",
    projection: "",
    origins: "",
    resolutions: "",
    matrixIds: "",
    sizes: "",
    tileSize: "",
    crossOrigin: "",
    rotateMap: "n",
    highDpiVariants: [],
  };
}

function textOf(value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return "";
}

export function parseDimensions(value: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const part of String(value || "").split(";")) {
    const eq = part.indexOf("=");
    if (eq < 1) continue;
    const key = part.slice(0, eq).trim();
    const item = part.slice(eq + 1).trim();
    if (key) result[key] = item;
  }
  return result;
}

export function stringifyDimensions(value: unknown): string {
  if (!value || typeof value !== "object" || Array.isArray(value)) return "";
  return Object.entries(value as Record<string, unknown>)
    .filter((entry) => textOf(entry[0]))
    .map(([key, item]) => `${key}=${textOf(item)}`)
    .join("; ");
}

export function parseOrigins(value: string): string[][] {
  return String(value || "")
    .split(";")
    .map((pair) => pair.trim().split(/[\s,]+/))
    .filter((pair) => pair.length === 2 && pair[0] !== "");
}

export function stringifyOrigins(value: unknown): string {
  if (typeof value === "string") return value;
  if (!Array.isArray(value)) return "";
  const pairs =
    value.length === 2 && !Array.isArray(value[0]) && !Array.isArray(value[1])
      ? [value]
      : value;
  return pairs
    .map((pair) => (Array.isArray(pair) ? pair.map(textOf).join(" ") : textOf(pair)))
    .filter((pair) => pair.trim() !== "")
    .join("; ");
}

export function parseList(value: string): string[] {
  return String(value || "")
    .split(",")
    .map((item) => item.trim())
    .filter((item) => item !== "");
}

export function stringifyList(value: unknown): string {
  if (typeof value === "string") return value;
  if (!Array.isArray(value)) return "";
  return value.map(textOf).filter((item) => item !== "").join(",");
}

export function parseSizes(value: string): number[][] | undefined {
  const result = String(value || "")
    .split(";")
    .map((pair) => pair.trim().split(/\s+/).map(Number))
    .filter((pair) => pair.length === 2 && !Number.isNaN(pair[0]) && !Number.isNaN(pair[1]));
  return result.length === 0 ? undefined : result;
}

export function stringifySizes(value: unknown): string {
  if (typeof value === "string") return value;
  if (!Array.isArray(value)) return "";
  return value
    .map((pair) => (Array.isArray(pair) ? pair.map(textOf).join(" ") : textOf(pair)))
    .filter((pair) => pair.trim() !== "")
    .join("; ");
}

export function parseTileSize(value: string): number | number[] | undefined {
  const parts = String(value || "")
    .trim()
    .split(/\s+/)
    .map(Number);
  if (parts.length === 1 && !Number.isNaN(parts[0]) && parts[0] > 0) return parts[0];
  if (parts.length === 2 && !Number.isNaN(parts[0]) && !Number.isNaN(parts[1])) {
    return parts;
  }
  return undefined;
}

export function stringifyTileSize(value: unknown): string {
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value.map(textOf).join(" ");
  return "";
}

function highDpiRowFromStored(value: unknown): WmtsHighDpiFormRow {
  const row =
    value && typeof value === "object" && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : {};
  return {
    minPixelRatio: textOf(row.minPixelRatio),
    matrixSet: textOf(row.matrixSet),
    origins: stringifyOrigins(row.origins),
    resolutions: stringifyList(row.resolutions),
    matrixIds: stringifyList(row.matrixIds),
    sizes: stringifySizes(row.sizes),
    tileSize: stringifyTileSize(row.tileSize),
    dimensions: stringifyDimensions(row.dimensions),
  };
}

export function wmtsFormFromStored(
  stored: unknown,
  fallback?: { layer?: string; style?: string },
): WmtsFormValues {
  const empty = emptyWmtsForm(fallback);
  if (!stored || typeof stored !== "object" || Array.isArray(stored)) return empty;
  const source = stored as Record<string, unknown>;
  const encoding = textOf(source.requestEncoding);
  return {
    ...empty,
    layer: textOf(source.layer) || empty.layer,
    url: textOf(source.url),
    matrixSet: textOf(source.matrixSet),
    style: source.style !== undefined ? textOf(source.style) : empty.style,
    requestEncoding: encoding || empty.requestEncoding,
    imageFormat: textOf(source.imageFormat),
    dimensions: stringifyDimensions(source.dimensions),
    projection: textOf(source.projection),
    origins: stringifyOrigins(source.origins ?? source.origin),
    resolutions: stringifyList(source.resolutions),
    matrixIds: stringifyList(source.matrixIds),
    sizes: stringifySizes(source.sizes),
    tileSize: stringifyTileSize(source.tileSize),
    crossOrigin: textOf(source.crossOrigin),
    rotateMap: textOf(source.rotateMap) || "n",
    highDpiVariants: Array.isArray(source.highDpiVariants)
      ? source.highDpiVariants.map(highDpiRowFromStored)
      : [],
  };
}

function storedHighDpiRow(row: WmtsHighDpiFormRow): Record<string, unknown> {
  const dimensions = parseDimensions(row.dimensions);
  const sizes = parseSizes(row.sizes);
  const tileSize = parseTileSize(row.tileSize);
  return {
    minPixelRatio: Number(row.minPixelRatio) || 0,
    matrixSet: row.matrixSet.trim(),
    origins: parseOrigins(row.origins),
    resolutions: parseList(row.resolutions),
    matrixIds: parseList(row.matrixIds),
    ...(sizes ? { sizes } : {}),
    ...(tileSize !== undefined ? { tileSize } : {}),
    ...(Object.keys(dimensions).length > 0 ? { dimensions } : {}),
  };
}

function rowIsComplete(row: WmtsHighDpiFormRow): boolean {
  const stored = storedHighDpiRow(row);
  const resolutions = stored.resolutions as string[];
  const matrixIds = stored.matrixIds as string[];
  return (
    Boolean(stored.matrixSet) &&
    (stored.minPixelRatio as number) > 0 &&
    (stored.origins as string[][]).length > 0 &&
    resolutions.length > 0 &&
    matrixIds.length > 0
  );
}

function isWmtsForm(value: Record<string, unknown>): boolean {
  return typeof value.dimensions === "string" || typeof value.origins === "string";
}

function formRow(value: unknown): WmtsHighDpiFormRow {
  const row =
    value && typeof value === "object" && !Array.isArray(value)
      ? (value as Partial<WmtsHighDpiFormRow>)
      : {};
  return { ...emptyHighDpiRow(), ...row };
}

function asWmtsForm(value: unknown): WmtsFormValues {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return emptyWmtsForm();
  }
  const source = value as Record<string, unknown>;
  if (!isWmtsForm(source)) return wmtsFormFromStored(value);
  const empty = emptyWmtsForm();
  return {
    ...empty,
    layer: textOf(source.layer),
    url: textOf(source.url),
    matrixSet: textOf(source.matrixSet),
    style: textOf(source.style),
    requestEncoding: textOf(source.requestEncoding) || "REST",
    imageFormat: textOf(source.imageFormat),
    dimensions: textOf(source.dimensions),
    projection: textOf(source.projection),
    origins: textOf(source.origins),
    resolutions: textOf(source.resolutions),
    matrixIds: textOf(source.matrixIds),
    sizes: textOf(source.sizes),
    tileSize: textOf(source.tileSize),
    crossOrigin: textOf(source.crossOrigin),
    rotateMap: textOf(source.rotateMap) || "n",
    highDpiVariants: Array.isArray(source.highDpiVariants)
      ? source.highDpiVariants.map(formRow)
      : [],
  };
}

export function wmtsStoredFromForm(value: unknown): Record<string, unknown> {
  const form = asWmtsForm(value);
  const dimensions = parseDimensions(form.dimensions);
  const sizes = parseSizes(form.sizes);
  const tileSize = parseTileSize(form.tileSize);
  return {
    layer: form.layer.trim(),
    url: form.url.trim(),
    matrixSet: form.matrixSet.trim(),
    style: form.style,
    requestEncoding: form.requestEncoding || "REST",
    imageFormat: form.imageFormat.trim(),
    ...(Object.keys(dimensions).length > 0 ? { dimensions } : {}),
    origins: parseOrigins(form.origins),
    resolutions: parseList(form.resolutions),
    matrixIds: parseList(form.matrixIds),
    ...(sizes ? { sizes } : {}),
    ...(tileSize !== undefined ? { tileSize } : {}),
    ...(form.crossOrigin.trim() ? { crossOrigin: form.crossOrigin.trim() } : {}),
    rotateMap: form.rotateMap || "n",
    highDpiVariants: form.highDpiVariants.filter(rowIsComplete).map(storedHighDpiRow),
  };
}

export function wmtsFormIssues(value: unknown): WmtsFormIssue[] {
  const form = asWmtsForm(value);
  const issues: WmtsFormIssue[] = [];
  if (!form.layer.trim()) issues.push("layer");
  if (!form.url.trim()) issues.push("url");
  if (!form.matrixSet.trim()) issues.push("matrixSet");
  if (!form.imageFormat.trim()) issues.push("imageFormat");
  if (parseOrigins(form.origins).length === 0) issues.push("origins");
  if (parseList(form.resolutions).length === 0) issues.push("resolutions");
  if (parseList(form.matrixIds).length === 0) issues.push("matrixIds");
  if (form.highDpiVariants.some((row) => !rowIsComplete(row))) {
    issues.push("highDpiVariants");
  }
  return issues;
}

export function urlWarningCode(url: string, requestEncoding: string): WmtsUrlWarning {
  if (!url.trim()) return "";
  const hasPlaceholders = /\{TileMatrix\}/i.test(url);
  if (requestEncoding === "KVP" && hasPlaceholders) return "kvp";
  if (requestEncoding !== "KVP" && !hasPlaceholders) return "template";
  return "";
}

function toPair(value: string): [number, number] | null {
  const parsed = parseTileSize(value);
  if (parsed === undefined) return null;
  return Array.isArray(parsed)
    ? [parsed[0] ?? 0, parsed[1] ?? 0]
    : [parsed, parsed];
}

export function highDpiTileFactor(row: WmtsHighDpiFormRow, baseTileSize: string): number {
  const variant = toPair(row.tileSize);
  if (!variant) return 1;
  const base = toPair(baseTileSize) ?? [256, 256];
  const widthFactor = variant[0] / base[0];
  if (widthFactor !== variant[1] / base[1]) return 1;
  const factor = widthFactor > 1 ? widthFactor : Number(row.minPixelRatio);
  if (!Number.isFinite(factor) || factor <= 1) return 1;
  return Number.isInteger(variant[0] / factor) && Number.isInteger(variant[1] / factor)
    ? factor
    : 1;
}

export function deriveHighDpiDimensions(
  baseDimensions: string,
  minPixelRatio: number,
  available: WmtsDimension[],
): string {
  const base = parseDimensions(baseDimensions);
  const result: Record<string, string> = {};
  for (const [key, item] of Object.entries(base)) {
    const match = /^dpi:(\d+(?:\.\d+)?)$/i.exec(item);
    if (match) {
      const scaled = Number(match[1]) * minPixelRatio;
      const candidate = `dpi:${Number.isInteger(scaled) ? scaled : scaled.toFixed(1)}`;
      const definition = available.find((dimension) => dimension.id === key);
      if (definition?.values.includes(candidate)) {
        result[key] = candidate;
        continue;
      }
    }
    result[key] = item;
  }
  return stringifyDimensions(result);
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function detectHighDpiCandidates(
  baseMatrixSet: string,
  matrixSetNames: string[],
  configured: string[],
): WmtsHighDpiCandidate[] {
  if (!baseMatrixSet) return [];
  const pattern = new RegExp(`^${escapeRegExp(baseMatrixSet)}x(\\d+)$`);
  return matrixSetNames.flatMap((name) => {
    const match = name.match(pattern);
    if (!match || configured.includes(name)) return [];
    return [{ matrixSet: name, minPixelRatio: Number(match[1]) }];
  });
}

function elementsNamed(root: Document | Element, localName: string): Element[] {
  return Array.from(root.getElementsByTagName("*")).filter(
    (element) => element.localName === localName,
  );
}

function childrenNamed(parent: Element, localName: string): Element[] {
  return Array.from(parent.children).filter((element) => element.localName === localName);
}

function childText(parent: Element, localName: string): string {
  return childrenNamed(parent, localName)[0]?.textContent?.trim() ?? "";
}

function linkHref(element: Element | undefined): string {
  if (!element) return "";
  const named =
    element.getAttribute("href") ??
    element.getAttribute("xlink:href") ??
    element.getAttributeNS("http://www.w3.org/1999/xlink", "href");
  if (named) return named;
  for (const attribute of Array.from(element.attributes)) {
    if (attribute.localName === "href" && attribute.value) return attribute.value;
  }
  return "";
}

function readLayer(element: Element): WmtsLayerInfo {
  const limits: WmtsLayerInfo["limits"] = {};
  const matrixSets: string[] = [];
  for (const link of childrenNamed(element, "TileMatrixSetLink")) {
    const name = childText(link, "TileMatrixSet");
    if (!name) continue;
    matrixSets.push(name);
    const rows = childrenNamed(link, "TileMatrixSetLimits").flatMap((limitsElement) =>
      childrenNamed(limitsElement, "TileMatrixLimits"),
    );
    if (rows.length === 0) continue;
    limits[name] = {};
    for (const row of rows) {
      const id = childText(row, "TileMatrix");
      if (!id) continue;
      limits[name][id] = {
        maxTileCol: Number(childText(row, "MaxTileCol")),
        maxTileRow: Number(childText(row, "MaxTileRow")),
      };
    }
  }

  const resources: WmtsResource[] = childrenNamed(element, "ResourceURL")
    .filter((resource) => resource.getAttribute("resourceType") === "tile")
    .map((resource) => ({
      format: resource.getAttribute("format") ?? "",
      template: resource.getAttribute("template") ?? "",
    }))
    .filter((resource) => resource.format);
  const formats =
    resources.length > 0
      ? resources
      : childrenNamed(element, "Format")
          .map((format) => ({ format: format.textContent?.trim() ?? "", template: "" }))
          .filter((resource) => resource.format);

  const styles = childrenNamed(element, "Style").map((style) => ({
    id: childText(style, "Identifier"),
    isDefault: style.getAttribute("isDefault") === "true",
    legendUrl: linkHref(childrenNamed(style, "LegendURL")[0]),
  }));

  return {
    id: childText(element, "Identifier"),
    title: childText(element, "Title"),
    abstract: childText(element, "Abstract"),
    matrixSets,
    limits,
    resources: formats,
    styles: styles.length > 0 ? styles : [FALLBACK_STYLE],
    dimensions: childrenNamed(element, "Dimension").map((dimension) => ({
      id: childText(dimension, "Identifier"),
      defaultValue: childText(dimension, "Default"),
      values: childrenNamed(dimension, "Value")
        .map((item) => item.textContent?.trim() ?? "")
        .filter(Boolean),
    })),
  };
}

function readMatrixSet(element: Element): WmtsMatrixSet {
  return {
    id: childText(element, "Identifier"),
    supportedCrs: childText(element, "SupportedCRS"),
    matrices: childrenNamed(element, "TileMatrix").map((matrix) => ({
      id: childText(matrix, "Identifier"),
      scaleDenominator: childText(matrix, "ScaleDenominator"),
      topLeftCorner: childText(matrix, "TopLeftCorner"),
      tileWidth: childText(matrix, "TileWidth"),
      tileHeight: childText(matrix, "TileHeight"),
      matrixWidth: childText(matrix, "MatrixWidth"),
      matrixHeight: childText(matrix, "MatrixHeight"),
    })),
  };
}

export function parseWmtsCapabilities(
  xml: string,
  serviceUrl = "",
): WmtsCapabilities {
  const document = new DOMParser().parseFromString(xml, "application/xml");
  const root = document.documentElement;
  if (!root || root.localName === "html" || root.localName === "parsererror") {
    throw new Error("WMTS GetCapabilities was not XML");
  }
  if (document.querySelector("parsererror")) {
    throw new Error("WMTS GetCapabilities was not XML");
  }

  const getTile = elementsNamed(document, "Operation").find(
    (element) => element.getAttribute("name") === "GetTile",
  );
  let getTileBaseUrl = "";
  const allowedGetTileEncodings: string[] = [];
  for (const get of getTile ? elementsNamed(getTile, "Get") : []) {
    const href = linkHref(get);
    if (href && !getTileBaseUrl) getTileBaseUrl = href.replace(/\?$/, "");
    for (const constraint of elementsNamed(get, "Constraint")) {
      if (constraint.getAttribute("name") !== "GetEncoding") continue;
      for (const value of elementsNamed(constraint, "Value")) {
        const encoding = (value.textContent ?? "").trim().toUpperCase();
        if (encoding && !allowedGetTileEncodings.includes(encoding)) {
          allowedGetTileEncodings.push(encoding);
        }
      }
    }
  }
  if (!getTileBaseUrl) getTileBaseUrl = serviceUrl.split("?")[0] ?? "";

  return {
    getTileBaseUrl,
    allowedGetTileEncodings,
    providerName: elementsNamed(document, "ProviderName")[0]?.textContent?.trim() ?? "",
    accessConstraints:
      elementsNamed(document, "AccessConstraints")[0]?.textContent?.trim() ?? "",
    layers: elementsNamed(document, "Layer")
      .filter((element) => element.parentElement?.localName === "Contents")
      .map(readLayer),
    matrixSets: elementsNamed(document, "TileMatrixSet")
      .filter((element) => element.parentElement?.localName === "Contents")
      .map(readMatrixSet),
  };
}

export function attributionFromCapabilities(caps: WmtsCapabilities): string {
  const parts: string[] = [];
  if (caps.providerName) parts.push(caps.providerName);
  if (caps.accessConstraints && caps.accessConstraints.toUpperCase() !== "NONE") {
    parts.push(caps.accessConstraints);
  }
  return parts.join(" – ");
}

export function layerById(
  caps: WmtsCapabilities | null,
  layerId: string,
): WmtsLayerInfo | undefined {
  return caps?.layers.find((layer) => layer.id === layerId);
}

export function matrixGeometry(
  caps: WmtsCapabilities | null,
  layerId: string,
  matrixSetName: string,
): WmtsMatrixGeometry | null {
  const matrixSet = caps?.matrixSets.find((item) => item.id === matrixSetName);
  if (!matrixSet || matrixSet.matrices.length === 0) return null;
  const limits = layerById(caps, layerId)?.limits[matrixSetName] ?? {};
  const origins = matrixSet.matrices
    .map((matrix) => {
      const parts = matrix.topLeftCorner.trim().split(/\s+/);
      if (parts.length !== 2) return matrix.topLeftCorner.trim();
      const first = Number(parts[0]);
      return !Number.isNaN(first) && first > 0
        ? `${parts[1]} ${parts[0]}`
        : `${parts[0]} ${parts[1]}`;
    })
    .filter(Boolean)
    .join("; ");
  const first = matrixSet.matrices[0];
  const tileSize =
    first?.tileWidth && first.tileHeight
      ? first.tileWidth === first.tileHeight
        ? first.tileWidth
        : `${first.tileWidth} ${first.tileHeight}`
      : "";
  return {
    projection: crsCode(matrixSet.supportedCrs),
    origins,
    resolutions: matrixSet.matrices
      .map((matrix) => String(Number(matrix.scaleDenominator) * 0.00028))
      .join(","),
    matrixIds: matrixSet.matrices.map((matrix) => matrix.id).join(","),
    sizes: matrixSet.matrices
      .map((matrix) => {
        const limit = limits[matrix.id];
        if (limit) return `${limit.maxTileCol + 1} ${limit.maxTileRow + 1}`;
        return `${matrix.matrixWidth} ${matrix.matrixHeight}`;
      })
      .filter((size) => size.trim() !== "")
      .join("; "),
    tileSize,
  };
}

export function defaultRequestEncoding(
  resources: WmtsResource[],
  allowedEncodings: string[],
): string {
  if (resources.some((resource) => resource.template)) return "REST";
  return allowedEncodings.includes("KVP") ? "KVP_TEMPLATE" : "KVP";
}

export function urlForEncoding(input: {
  requestEncoding: string;
  url: string;
  imageFormat: string;
  dimensions: string;
  getTileBaseUrl: string;
  resources: WmtsResource[];
  selectedResource: string;
}): string {
  if (input.requestEncoding === "KVP") return input.getTileBaseUrl || input.url;
  if (input.requestEncoding === "KVP_TEMPLATE") {
    if (!input.getTileBaseUrl) return input.url;
    const params = [
      "SERVICE=WMTS",
      "REQUEST=GetTile",
      "VERSION=1.0.0",
      "LAYER={Layer}",
      "STYLE={Style}",
      `FORMAT=${input.imageFormat || "image/png"}`,
      "TILEMATRIXSET={TileMatrixSet}",
      "TILEMATRIX={TileMatrix}",
      "TILEROW={TileRow}",
      "TILECOL={TileCol}",
    ];
    for (const key of Object.keys(parseDimensions(input.dimensions))) {
      params.push(`${key}={${key}}`);
    }
    const base = input.getTileBaseUrl.replace(/\?$/, "");
    return `${base}${base.includes("?") ? "&" : "?"}${params.join("&")}`;
  }
  const resource = input.resources[Number(input.selectedResource)];
  return resource?.template || input.url;
}

export interface WmtsLayerSelection {
  patch: Partial<WmtsFormValues>;
  title: string;
  abstract: string;
  legendUrl: string;
}

export function selectionForLayer(
  caps: WmtsCapabilities,
  layerId: string,
): WmtsLayerSelection {
  const layer = layerById(caps, layerId);
  if (!layer) {
    return {
      patch: {
        layer: "",
        matrixSet: "",
        imageFormat: "",
        dimensions: "",
        url: "",
        style: "",
        requestEncoding: "REST",
        highDpiVariants: [],
      },
      title: "",
      abstract: "",
      legendUrl: "",
    };
  }
  const style = layer.styles.find((item) => item.isDefault) ?? layer.styles[0];
  const dimensions: Record<string, string> = {};
  for (const dimension of layer.dimensions) {
    if (dimension.id && dimension.defaultValue) {
      dimensions[dimension.id] = dimension.defaultValue;
    }
  }
  const requestEncoding = defaultRequestEncoding(
    layer.resources,
    caps.allowedGetTileEncodings,
  );
  const imageFormat = layer.resources[0]?.format ?? "";
  const dimensionText = stringifyDimensions(dimensions);
  return {
    patch: {
      layer: layerId,
      matrixSet: "",
      style: style?.id ?? "",
      imageFormat,
      dimensions: dimensionText,
      requestEncoding,
      url: urlForEncoding({
        requestEncoding,
        url: "",
        imageFormat,
        dimensions: dimensionText,
        getTileBaseUrl: caps.getTileBaseUrl,
        resources: layer.resources,
        selectedResource: layer.resources[0] ? "0" : "",
      }),
      highDpiVariants: [],
    },
    title: layer.title,
    abstract: layer.abstract,
    legendUrl: style?.legendUrl ?? "",
  };
}

export function highDpiRowForCandidate(
  caps: WmtsCapabilities,
  layerId: string,
  candidate: WmtsHighDpiCandidate,
  baseDimensions: string,
): WmtsHighDpiFormRow {
  const geometry = matrixGeometry(caps, layerId, candidate.matrixSet);
  const dimensions = layerById(caps, layerId)?.dimensions ?? [];
  return {
    minPixelRatio: String(candidate.minPixelRatio),
    matrixSet: candidate.matrixSet,
    origins: geometry?.origins ?? "",
    resolutions: geometry?.resolutions ?? "",
    matrixIds: geometry?.matrixIds ?? "",
    sizes: geometry?.sizes ?? "",
    tileSize: geometry?.tileSize ?? "",
    dimensions: deriveHighDpiDimensions(
      baseDimensions,
      candidate.minPixelRatio,
      dimensions,
    ),
  };
}
