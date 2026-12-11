import { useState } from "react";
import type {
  FieldValues,
  UseFormGetValues,
  UseFormSetValue,
} from "react-hook-form";
import type { LayerInfoClickModalValues } from "../components/layer-infoclick-modal";
import type {
  SublayerInfo,
  SublayersInfo,
} from "../feature-info/infoclick-target";

interface Options {
  getValues: UseFormGetValues<FieldValues>;
  setValue: UseFormSetValue<FieldValues>;
  savedSublayersInfo: SublayersInfo;
}

export function useSublayerInfoClickModal({
  getValues,
  setValue,
  savedSublayersInfo,
}: Options) {
  const [open, setOpen] = useState(false);
  const [layerName, setLayerName] = useState<string>("");

  const openFor = (sublayer: string) => {
    setLayerName(sublayer);
    setOpen(true);
  };

  const close = () => {
    setOpen(false);
    setLayerName("");
  };

  const currentSublayers = () =>
    (getValues("infoClickSettings.options") as SublayersInfo | undefined) ??
    savedSublayersInfo;

  const apply = ({
    legendUrl,
    hasLabelStyle = false,
    ...data
  }: LayerInfoClickModalValues) => {
    if (!layerName) return;

    const current = currentSublayers();
    const baseline = savedSublayersInfo[layerName];
    const row: Record<string, unknown> = {
      ...(current[layerName] ?? baseline ?? { definition: "", queryable: false }),
    };
    const fields: Record<string, string | undefined> = {
      ...data,
      legend: legendUrl,
    };
    for (const [key, value] of Object.entries(fields)) {
      const text = value ?? "";
      if (text !== "" || (baseline !== undefined && key in baseline)) {
        row[key] = text;
      } else {
        delete row[key];
      }
    }
    if (hasLabelStyle || (baseline !== undefined && "hasLabelStyle" in baseline)) {
      row.hasLabelStyle = hasLabelStyle;
    } else {
      delete row.hasLabelStyle;
    }
    setValue(
      "infoClickSettings.options",
      { ...current, [layerName]: row as SublayerInfo },
      { shouldDirty: true, shouldValidate: true },
    );
  };

  const row: Record<string, unknown> = currentSublayers()[layerName] ?? {};
  const text = (key: string) => (typeof row[key] === "string" ? row[key] : "");
  const layerLegend = getValues("legendUrl");
  const initialValues = {
    caption: text("caption"),
    legendUrl: text("legend"),
    legendIcon: text("legendIcon"),
    style: text("style"),
    hasLabelStyle: row.hasLabelStyle === true,
    labelStyle: text("labelStyle"),
    infoclickIcon: text("infoclickIcon"),
    searchDisplayName: text("searchDisplayName"),
    secondaryLabelFields: text("secondaryLabelFields"),
    searchShortDisplayName: text("searchShortDisplayName"),
    searchUrl: text("searchUrl"),
    searchPropertyName: text("searchPropertyName"),
    searchOutputFormat: text("searchOutputFormat"),
    searchGeometryField: text("searchGeometryField"),
  };

  return {
    open,
    layerName,
    openFor,
    close,
    apply,
    initialValues,
    layerLegendUrl: typeof layerLegend === "string" ? layerLegend : "",
  };
}
