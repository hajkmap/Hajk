import type { FieldValues } from "react-hook-form";
import type { LayerUpdateInput } from "../../../api/layers";
import { buildLayerUpdatePayload } from "../../../api/layers/build-layer-payload";
import { fromDateTimeLocal } from "../../../lib/availability";
import { vectorOptionsFromForm } from "../components/vector-options";
import { wmtsStoredFromForm } from "../components/wmts-fields";
import {
  toInfoClickLayers,
  type InfoClickTarget,
  type SublayersInfo,
} from "../feature-info/infoclick-target";
import type { LayerCategory } from "../layer-category";
import { resolveGeometryFieldFromPayload } from "../layer-settings-form-values";
import { editingOptionsFrom } from "../types/editing-layer";

export interface WmtsFormValue {
  layer?: string;
  style?: string;
}

export const wmtsFormValue = (data: FieldValues) =>
  (data.options as { wmts?: WmtsFormValue } | undefined)?.wmts;

const ROTATE_DIRECTIONS = new Set(["n", "e", "s", "w"]);

function rotateDirection(value: unknown): string {
  return typeof value === "string" && ROTATE_DIRECTIONS.has(value) ? value : "n";
}

const toNumber = (v: unknown) => {
  if (typeof v === "string") {
    const trimmed = v.trim();
    if (trimmed === "") return undefined;
    const n = Number(trimmed);
    return Number.isNaN(n) ? undefined : n;
  }
  if (typeof v === "number") {
    return Number.isNaN(v) ? undefined : v;
  }
  return undefined;
};

const toArray = (v: unknown) =>
  Array.isArray(v)
    ? (v as string[])
    : typeof v === "string"
      ? v
          .split(",")
          .map((s) => s.trim())
          .filter((s) => s.length > 0)
      : undefined;

interface FormContext {
  layerCategory: LayerCategory;
  isWmtsLayer: boolean;
  isVectorLayer: boolean;
  isWmsLayer: boolean;
  infoClickTarget: InfoClickTarget | undefined;
  savedSublayersInfo: SublayersInfo;
  chosenLayers: string[] | undefined;
  savedLayers: string[] | undefined;
  editing: Record<string, unknown> | undefined;
}

export function layerInputFromForm(data: FieldValues, ctx: FormContext) {
  const wmtsValue = wmtsFormValue(data);
  const options = data.options as Record<string, unknown> | undefined;
  const searchSettings = data.searchSettings as
    | {
        searchFields?: unknown;
        geometryField?: string;
        outputFormat?: string;
        aliasDict?: string;
      }
    | undefined;

  return buildLayerUpdatePayload(ctx.layerCategory, {
    name: data.name,
    serviceId: data.serviceId,
    internalName: data.internalName,
    description: data.description,
    visibleForGroups: data.visibleForGroups as string[] | undefined,
    opacity: toNumber(data.opacity),
    minZoom: toNumber(data.minZoom),
    maxZoom: toNumber(data.maxZoom),
    minMaxZoomAlertOnToggleOnly: data.minMaxZoomAlertOnToggleOnly,
    tiled: data.tiled,
    singleTile: data.singleTile,
    hidpi: data.hidpi,
    imageFormat: data.imageFormat,
    customRatio: toNumber(data.customRatio),
    timeSliderVisible: data.timeSliderVisible,
    timeSliderStart: data.timeSliderStart,
    timeSliderEnd: data.timeSliderEnd,
    hideExpandArrow: data.hideExpandArrow,
    zIndex: toNumber(data.zIndex),
    showMetadata: data.showMetadata,
    infoClickActive: data.infoClickActive,
    style: ctx.isWmtsLayer ? (wmtsValue?.style ?? "") : data.style,
    legendUrl: data.legendUrl,
    legendIconUrl: data.legendIconUrl,
    legendOptions: data.legendOptions,
    metadata: data.metadata,
    searchSettings: {
      searchFields: toArray(searchSettings?.searchFields),
      geometryField: searchSettings?.geometryField,
      outputFormat: searchSettings?.outputFormat,
      aliasDict: searchSettings?.aliasDict,
    },
    infoClickSettings: {
      ...(data.infoClickSettings as Record<string, unknown>),
      active: data.infoClickActive !== false,
      legend: typeof data.legendUrl === "string" ? data.legendUrl : "",
      legendIcon:
        typeof data.legendIconUrl === "string" ? data.legendIconUrl : "",
      options:
        ctx.infoClickTarget === "sublayers"
          ? toInfoClickLayers(
              (data.infoClickSettings as { options?: SublayersInfo })
                ?.options ?? ctx.savedSublayersInfo,
              (ctx.chosenLayers ?? ctx.savedLayers ?? []).filter(Boolean),
            )
          : [],
    },
    options: {
      keyword: options?.keyword as string | undefined,
      category: options?.category as string | undefined,
      layerDisplayDescription: options?.layerDisplayDescription as
        | string
        | undefined,
      geoWebCache: options?.geoWebCache as boolean | undefined,
      showAttributeTableButton: options?.showAttributeTableButton as
        | boolean
        | undefined,
      ...(ctx.layerCategory === "display" &&
      (ctx.isWmsLayer || ctx.isVectorLayer)
        ? {
            rotateMap: rotateDirection(options?.rotateMap),
          }
        : {}),
      ...(ctx.isWmsLayer
        ? {
            defaultCqlFilter:
              typeof options?.defaultCqlFilter === "string"
                ? options.defaultCqlFilter
                : "",
          }
        : {}),
      visible: options?.visible === false ? "false" : "true",
      visibleFrom: fromDateTimeLocal(options?.visibleFrom),
      visibleUntil: fromDateTimeLocal(
        options?.visibleUntil,
      ),
      ...(ctx.isVectorLayer ? vectorOptionsFromForm(data.options) : {}),
      ...(ctx.isWmtsLayer ? { wmts: wmtsStoredFromForm(wmtsValue) } : {}),
      ...ctx.editing,
    },
    selectedLayers: ctx.isWmtsLayer
      ? [String(wmtsValue?.layer ?? "").trim()]
      : ctx.chosenLayers,
  });
}

interface UpdateContext {
  layerCategory: LayerCategory;
  savedOptions: unknown;
  editing: Record<string, unknown> | undefined;
}

const asOptions = (value: unknown) =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : ({} as Record<string, unknown>);

export function editingOptionsToSave(formOptions: unknown) {
  const options = asOptions(formOptions);
  return {
    ...editingOptionsFrom(options),
    editableFields: Array.isArray(options.editableFields)
      ? options.editableFields
      : [],
    nonEditableFields: Array.isArray(options.nonEditableFields)
      ? options.nonEditableFields
      : [],
  };
}

export function layerUpdatePayload(
  layerData: LayerUpdateInput,
  ctx: UpdateContext,
) {
  const existingOptions = asOptions(ctx.savedOptions);
  const newOptions = asOptions(layerData.options);

  const updatedOptions: Record<string, unknown> = {
    ...existingOptions,
    ...newOptions,
    keyword: newOptions.keyword ?? existingOptions.keyword,
    category: newOptions.category ?? existingOptions.category,
    geoWebCache: newOptions.geoWebCache ?? existingOptions.geoWebCache,
    showAttributeTableButton:
      newOptions.showAttributeTableButton ??
      existingOptions.showAttributeTableButton,
    layerDisplayDescription:
      newOptions.layerDisplayDescription ??
      existingOptions.layerDisplayDescription,
    ...ctx.editing,
  };
  delete updatedOptions.layersInfo;
  delete updatedOptions.displayFields;
  delete updatedOptions.secondaryLabelFields;
  delete updatedOptions.shortDisplayFields;
  if (ctx.layerCategory === "search") {
    for (const key of Object.keys(updatedOptions)) {
      if (
        key !== "visible" &&
        key !== "visibleFrom" &&
        key !== "visibleUntil"
      ) {
        delete updatedOptions[key];
      }
    }
  }

  const geometryField = resolveGeometryFieldFromPayload(
    layerData as Record<string, unknown>,
  );

  return buildLayerUpdatePayload(ctx.layerCategory, {
    name: layerData.name,
    serviceId: layerData.serviceId,
    selectedLayers: layerData.selectedLayers,
    internalName: layerData.internalName,
    description: layerData.description,
    visibleForGroups: layerData.visibleForGroups,
    geometryField,
    hidpi: layerData.hidpi,
    imageFormat: layerData.imageFormat,
    tiled: layerData.tiled,
    singleTile: layerData.singleTile,
    customRatio: layerData.customRatio,
    timeSliderVisible: layerData.timeSliderVisible,
    timeSliderStart: layerData.timeSliderStart,
    timeSliderEnd: layerData.timeSliderEnd,
    hideExpandArrow: layerData.hideExpandArrow,
    zIndex: layerData.zIndex,
    style: layerData.style,
    opacity: layerData.opacity,
    minMaxZoomAlertOnToggleOnly: layerData.minMaxZoomAlertOnToggleOnly,
    minZoom: layerData.minZoom,
    maxZoom: layerData.maxZoom,
    infoClickActive: layerData?.infoClickActive,
    showMetadata: layerData?.showMetadata,
    legendUrl: layerData?.legendUrl,
    legendIconUrl: layerData?.legendIconUrl,
    legendOptions: layerData?.legendOptions,
    options: updatedOptions,
    metadata: {
      title: layerData?.metadata?.title,
      description: layerData?.metadata?.description,
      owner: layerData?.metadata?.owner,
      url: layerData?.metadata?.url,
      urlTitle: layerData?.metadata?.urlTitle,
      urlOpenData: layerData?.metadata?.urlOpenData,
      attribution: layerData?.metadata?.attribution,
    },
    searchSettings: {
      searchFields: layerData?.searchSettings?.searchFields,
      outputFormat: layerData?.searchSettings?.outputFormat,
      geometryField,
      aliasDict: layerData?.searchSettings?.aliasDict ?? layerData?.aliasDict,
    },
    infoClickSettings: {
      sortDescending: layerData?.infoClickSettings?.sortDescending,
      definition: layerData?.infoClickSettings?.definition,
      icon: layerData?.infoClickSettings?.icon,
      sortProperty: layerData?.infoClickSettings?.sortProperty,
      format: layerData?.infoClickSettings?.format,
      sortMethod: layerData?.infoClickSettings?.sortMethod,
      active: layerData?.infoClickSettings?.active,
      displayFields: layerData?.infoClickSettings?.displayFields,
      secondaryLabelFields: layerData?.infoClickSettings?.secondaryLabelFields,
      shortDisplayFields: layerData?.infoClickSettings?.shortDisplayFields,
      legend: layerData?.infoClickSettings?.legend,
      legendIcon: layerData?.infoClickSettings?.legendIcon,
      options: layerData?.infoClickSettings?.options,
    },
  });
}
