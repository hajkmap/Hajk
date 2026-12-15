import { hfetch } from "utils/FetchWrapper";
import { kindFromType, NULL_VALUE } from "./cqlRows";

const GEOMETRY_NAMES = new Set([
  "geom",
  "the_geom",
  "geometry",
  "wkb_geometry",
  "shape",
]);

export const DOWNLOAD_FORMATS = [
  { id: "csv", label: "CSV", outputFormat: "csv" },
  { id: "geojson", label: "GeoJSON", outputFormat: "application/json" },
  { id: "shape", label: "Shape (zip)", outputFormat: "SHAPE-ZIP" },
];

export const VALUE_PAGE_SIZE = 500;

export function compareDisplayText(a, b) {
  if (a === NULL_VALUE) return 1;
  if (b === NULL_VALUE) return -1;
  return String(a).localeCompare(String(b), "sv", { numeric: true });
}

function getWmsUrl(source, layer) {
  return (
    source?.get?.("url") ||
    layer?.get?.("url") ||
    (typeof source?.getUrls === "function" ? source.getUrls()?.[0] : null) ||
    (typeof source?.getUrl === "function" ? source.getUrl() : null)
  );
}

function getWfsRequestParts(layer) {
  const source = layer?.getSource?.();
  const rawUrl = getWmsUrl(source, layer);
  if (!rawUrl) return null;
  const url = String(rawUrl).replace("wms", "wfs");
  const typeName = String(source?.getParams?.()?.LAYERS || "")
    .split(",")[0]
    .trim();
  if (!typeName) return null;
  return { url, typeName, glue: url.includes("?") ? "&" : "?" };
}

function cqlParam(cql) {
  return cql ? `&CQL_FILTER=${encodeURIComponent(cql)}` : "";
}

function matchFeatureType(featureTypes, typeName) {
  if (!Array.isArray(featureTypes) || featureTypes.length === 0) return null;
  const localName = typeName.split(":").pop();
  return (
    featureTypes.find((type) => type.typeName === typeName) ||
    featureTypes.find((type) => type.typeName === localName) ||
    featureTypes.find((type) => typeName.endsWith(`:${type.typeName}`)) ||
    featureTypes[0]
  );
}

function isGeometryProperty(name, type = "") {
  const lowerName = (name || "").toLowerCase();
  const lowerType = (type || "").toLowerCase();
  return (
    GEOMETRY_NAMES.has(lowerName) ||
    lowerType.includes("geometry") ||
    lowerType.includes("gml:")
  );
}

function toFieldInfos(properties) {
  return properties
    .filter((p) => p.name && !isGeometryProperty(p.name, p.type))
    .map((p) => ({ name: p.name, kind: kindFromType(p.localType || p.type) }));
}

/**
 * Fetch the layer's attributes with their data types.
 * @returns {Promise<Array<{name: string, kind: string}>>}
 */
export async function fetchFieldInfos(layer) {
  const parts = getWfsRequestParts(layer);
  if (!parts) return [];
  const { url, typeName, glue } = parts;
  const baseUrl = `${url}${glue}service=WFS&version=1.0.0&request=DescribeFeatureType&typeName=${encodeURIComponent(
    typeName
  )}`;

  try {
    const response = await hfetch(`${baseUrl}&outputFormat=application/json`);
    const featureInfo = await response.json();
    const featureType = matchFeatureType(featureInfo.featureTypes, typeName);
    if (featureType?.properties) return toFieldInfos(featureType.properties);
  } catch {
    // Fall back to XML DescribeFeatureType below.
  }

  try {
    const response = await hfetch(baseUrl);
    const xml = new DOMParser().parseFromString(
      await response.text(),
      "text/xml"
    );
    const elements = xml.getElementsByTagName("xsd:element").length
      ? xml.getElementsByTagName("xsd:element")
      : xml.getElementsByTagName("element");
    return toFieldInfos(
      Array.from(elements)
        .slice(1)
        .map((el) => ({
          name: el.getAttribute("name"),
          type: el.getAttribute("type") || "",
        }))
    );
  } catch (err) {
    console.error("DescribeFeatureType error:", err);
    return [];
  }
}

function readProperty(properties, attribute) {
  if (!properties || !attribute) return undefined;
  if (Object.prototype.hasOwnProperty.call(properties, attribute)) {
    return properties[attribute];
  }
  const match = Object.keys(properties).find(
    (key) => key.split(":").pop().toLowerCase() === attribute.toLowerCase()
  );
  return match ? properties[match] : undefined;
}

function normalizeDisplayValue(raw) {
  if (raw == null || raw === "") return NULL_VALUE;
  return String(raw);
}

/**
 * Fetch one page of values for an attribute. Each page reads up to
 * {@link VALUE_PAGE_SIZE} objects matching `cql`. With `sorted`, the server
 * returns them ordered by the attribute, and `lastValue` is the raw value of
 * the last object.
 * @returns {Promise<{values: string[], count: number, done: boolean, firstId: string|null, lastValue: *, total: number|null, failed: boolean}>}
 */
export async function fetchFieldValuePage(
  layer,
  field,
  cql,
  { startIndex = 0, sorted = false, count: pageSize = VALUE_PAGE_SIZE } = {}
) {
  const empty = {
    values: [],
    count: 0,
    done: true,
    firstId: null,
    lastValue: null,
    total: null,
    failed: false,
  };
  if (!field) return empty;
  const parts = getWfsRequestParts(layer);
  if (!parts) return empty;
  const { url, typeName, glue } = parts;
  const sortParam = sorted
    ? `&sortBy=${encodeURIComponent(`${field} ASC`)}`
    : "";

  try {
    const response = await hfetch(
      `${url}${glue}service=WFS&version=2.0.0&request=GetFeature&typeNames=${encodeURIComponent(
        typeName
      )}&propertyName=${encodeURIComponent(
        field
      )}&outputFormat=application/json&count=${pageSize}&startIndex=${startIndex}${sortParam}${cqlParam(
        cql
      )}`
    );
    const data = await response.json();
    const features = data.features || [];
    const values = features.map((feature) =>
      normalizeDisplayValue(readProperty(feature.properties, field))
    );
    const total = Number(data.numberMatched ?? data.totalFeatures);
    const count = features.length;
    const done =
      count < pageSize ||
      (Number.isFinite(total) && startIndex + count >= total);
    return {
      values,
      count,
      done,
      firstId: features[0]?.id ?? null,
      lastValue: count
        ? readProperty(features[count - 1].properties, field)
        : null,
      total: Number.isFinite(total) ? total : null,
      failed: false,
    };
  } catch {
    return { ...empty, failed: true };
  }
}

/**
 * Number of features matching the given CQL, or null if the server couldn't
 * answer.
 */
export async function fetchHitCount(layer, cql) {
  const parts = getWfsRequestParts(layer);
  if (!parts) return null;
  const { url, typeName, glue } = parts;

  try {
    const response = await hfetch(
      `${url}${glue}service=WFS&version=1.1.0&request=GetFeature&typeName=${encodeURIComponent(
        typeName
      )}&resultType=hits${cqlParam(cql)}`
    );
    const xml = new DOMParser().parseFromString(
      await response.text(),
      "text/xml"
    );
    const root = xml.documentElement;
    const count =
      root?.getAttribute("numberOfFeatures") ??
      root?.getAttribute("numberMatched");
    const number = Number(count);
    return count != null && Number.isFinite(number) ? number : null;
  } catch {
    return null;
  }
}

export function buildDownloadUrl(layer, cql, outputFormat) {
  const parts = getWfsRequestParts(layer);
  if (!parts) return null;
  const { url, typeName, glue } = parts;
  return `${url}${glue}service=WFS&version=2.0.0&request=GetFeature&typeNames=${encodeURIComponent(
    typeName
  )}&outputFormat=${encodeURIComponent(outputFormat)}${cqlParam(cql)}`;
}
