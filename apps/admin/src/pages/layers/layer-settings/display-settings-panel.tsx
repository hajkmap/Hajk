import { FormGroup, MenuItem } from "@mui/material";
import {
  Controller,
  useWatch,
  type Control,
  type FieldErrors,
  type FieldValues,
  type UseFormRegister,
  type UseFormSetValue,
} from "react-hook-form";
import { useTranslation } from "react-i18next";
import {
  SelectWithHelp,
  TextFieldWithHelp,
} from "../../../components/form-components/field-label-with-help";
import FormFieldGrid, {
  FormFieldRow,
} from "../../../components/form-components/form-field-grid";
import FormPanel from "../../../components/form-components/form-panel";
import { SettingsSearchField } from "../../../components/form-components/searchable-field";
import SearchablePanel from "../../../components/form-components/searchable-panel";
import { useSettingsSearchLabels } from "../../../hooks/use-settings-search-labels";
import FileUrlField from "../components/file-url-field";
import LegendPreview, {
  automaticLegendUrl,
  type LegendSource,
} from "../components/legend-preview";
import CheckboxField from "./checkbox-field";
import type { SettingsSearchProps } from "./settings-search-props";

interface DisplaySettingsPanelProps {
  control: Control<FieldValues>;
  register: UseFormRegister<FieldValues>;
  setValue: UseFormSetValue<FieldValues>;
  errors: FieldErrors<FieldValues>;
  search: SettingsSearchProps;
  styles: { name: string }[] | undefined;
  isWmtsLayer: boolean;
  isVectorLayer: boolean;
  isWmsLayer: boolean;
  showWmsDisplayOptions: boolean;
  serviceUrl?: string;
  legendLayerName?: string;
}

export default function DisplaySettingsPanel({
  control,
  register,
  setValue,
  errors,
  search,
  styles,
  isWmtsLayer,
  isVectorLayer,
  isWmsLayer,
  showWmsDisplayOptions,
  serviceUrl = "",
  legendLayerName = "",
}: DisplaySettingsPanelProps) {
  const showRotateMap = isWmsLayer || isVectorLayer;
  const { t } = useTranslation();
  const legendUrl = String(
    useWatch({ control, name: "legendUrl" }) ?? "",
  ).trim();
  const legendIcon = String(
    useWatch({ control, name: "legendIconUrl" }) ?? "",
  ).trim();
  const style = String(useWatch({ control, name: "style" }) ?? "");
  const legendSource: LegendSource = legendIcon
    ? "icon"
    : legendUrl
      ? "custom"
      : "automatic";
  const legendPreview =
    legendIcon ||
    legendUrl ||
    (isWmsLayer && serviceUrl && legendLayerName
      ? automaticLegendUrl(serviceUrl, legendLayerName, style)
      : "");
  const settingsSearchLabels = useSettingsSearchLabels();

  return (
    <SearchablePanel
      panelTitleKeywords={settingsSearchLabels("layers.settings")}
      keywords={[
        ...settingsSearchLabels(
          "layers.opacity",
          "layers.minZoom",
          "layers.maxZoom",
          ...(isWmtsLayer ? [] : ["layers.zIndex"]),
          "layers.style",
          "layers.legendOptions",
          "layers.legend",
          "layers.legendIcon",
          "layers.minMaxZoomAlertOnToggleOnly",
          ...(showRotateMap ? ["layers.rotateMap"] : []),
          ...(isWmsLayer ? ["layers.defaultCqlFilter"] : []),
        ),
        "opacitet",
        "opacity",
        "teckenförklaring",
      ]}
      fields={[
        "opacity",
        "minZoom",
        "maxZoom",
        ...(isWmtsLayer ? [] : ["zIndex"]),
        "style",
        "legendOptions",
        "legendUrl",
        "legendIconUrl",
        ...(showRotateMap ? ["options.rotateMap"] : []),
        ...(isWmsLayer ? ["options.defaultCqlFilter"] : []),
      ]}
      {...search}
    >
      <FormPanel title={t("layers.settings")}>
        <FormFieldGrid>
          {showWmsDisplayOptions && (
            <SettingsSearchField
              labelKeys={["layers.style"]}
              fields={["style"]}
              {...search}
            >
              <FormFieldRow>
                <Controller
                  name="style"
                  control={control}
                  render={({ field }) => (
                    <SelectWithHelp
                      labelKey="layers.style"
                      helpKey="layers.help.style"
                      {...field}
                      displayEmpty
                      value={(field.value as string) ?? ""}
                      renderValue={(value: unknown) =>
                        value === "" ? "<default>" : String(value)
                      }
                    >
                      <MenuItem value="">{"<default>"}</MenuItem>
                      {(styles ?? []).map((s) => (
                        <MenuItem key={s.name} value={s.name}>
                          {s.name}
                        </MenuItem>
                      ))}
                    </SelectWithHelp>
                  )}
                />
              </FormFieldRow>
            </SettingsSearchField>
          )}
          <SettingsSearchField
            labelKeys={["layers.opacity"]}
            fields={["opacity"]}
            synonyms={["opacitet", "opacity"]}
            {...search}
          >
            <FormFieldRow>
              <TextFieldWithHelp
                labelKey="layers.opacity"
                helpKey="layers.help.opacity"
                fullWidth
                type="number"
                slotProps={{
                  htmlInput: {
                    min: 0,
                    max: 1,
                    step: 0.01,
                  },
                }}
                {...register("opacity", {
                  valueAsNumber: true,
                  min: { value: 0, message: t("layers.opacityRange") },
                  max: { value: 1, message: t("layers.opacityRange") },
                })}
                error={!!errors.opacity}
                helperText={
                  (errors.opacity as unknown as { message?: string })?.message
                }
              />
            </FormFieldRow>
          </SettingsSearchField>
          <SettingsSearchField
            labelKeys={["layers.minZoom"]}
            fields={["minZoom"]}
            {...search}
          >
            <FormFieldRow>
              <TextFieldWithHelp
                labelKey="layers.minZoom"
                helpKey="layers.help.minZoom"
                fullWidth
                type="number"
                slotProps={{
                  htmlInput: { step: 1 },
                }}
                helperText={t("layers.zoomNegativeOneHint")}
                {...register("minZoom")}
              />
            </FormFieldRow>
          </SettingsSearchField>
          <SettingsSearchField
            labelKeys={["layers.maxZoom"]}
            fields={["maxZoom"]}
            {...search}
          >
            <FormFieldRow>
              <TextFieldWithHelp
                labelKey="layers.maxZoom"
                helpKey="layers.help.maxZoom"
                fullWidth
                type="number"
                slotProps={{
                  htmlInput: { step: 1 },
                }}
                helperText={t("layers.zoomNegativeOneHint")}
                {...register("maxZoom")}
              />
            </FormFieldRow>
          </SettingsSearchField>
          {!isWmtsLayer && (
            <SettingsSearchField
              labelKeys={["layers.zIndex"]}
              fields={["zIndex"]}
              {...search}
            >
              <FormFieldRow>
                <TextFieldWithHelp
                  labelKey="layers.zIndex"
                  helpKey="layers.help.zIndex"
                  fullWidth
                  type="number"
                  slotProps={{
                    htmlInput: { step: 1 },
                  }}
                  {...register("zIndex")}
                />
              </FormFieldRow>
            </SettingsSearchField>
          )}
          {!isVectorLayer && !isWmtsLayer && (
            <SettingsSearchField
              labelKeys={["layers.legendOptions"]}
              fields={["legendOptions"]}
              synonyms={["teckenförklaring", "legend"]}
              {...search}
            >
              <FormFieldRow>
                <TextFieldWithHelp
                  labelKey="layers.legendOptions"
                  helpKey="layers.help.legendOptions"
                  fullWidth
                  {...register("legendOptions")}
                />
              </FormFieldRow>
            </SettingsSearchField>
          )}
          {showRotateMap && (
            <SettingsSearchField
              labelKeys={["layers.rotateMap"]}
              fields={["options.rotateMap"]}
              synonyms={["norr", "rotation", "rotate"]}
              {...search}
            >
              <FormFieldRow>
                <Controller
                  name="options.rotateMap"
                  control={control}
                  render={({ field }) => (
                    <SelectWithHelp
                      labelKey="layers.rotateMap"
                      helpKey="layers.help.rotateMap"
                      {...field}
                      value={
                        typeof field.value === "string" && field.value
                          ? field.value
                          : "n"
                      }
                    >
                      <MenuItem value="n">{t("layers.rotateMapNorth")}</MenuItem>
                      <MenuItem value="e">{t("layers.rotateMapEast")}</MenuItem>
                      <MenuItem value="s">{t("layers.rotateMapSouth")}</MenuItem>
                      <MenuItem value="w">{t("layers.rotateMapWest")}</MenuItem>
                    </SelectWithHelp>
                  )}
                />
              </FormFieldRow>
            </SettingsSearchField>
          )}
          {isWmsLayer && (
            <SettingsSearchField
              labelKeys={["layers.defaultCqlFilter"]}
              fields={["options.defaultCqlFilter"]}
              synonyms={["cql", "filter"]}
              {...search}
            >
              <FormFieldRow>
                <TextFieldWithHelp
                  labelKey="layers.defaultCqlFilter"
                  helpKey="layers.help.defaultCqlFilter"
                  fullWidth
                  placeholder="foo='bar' AND fii='baz'"
                  {...register("options.defaultCqlFilter")}
                />
              </FormFieldRow>
            </SettingsSearchField>
          )}
          <SettingsSearchField
            labelKeys={["layers.minMaxZoomAlertOnToggleOnly"]}
            {...search}
          >
            <FormFieldRow newRow={isWmtsLayer}>
              <FormGroup>
                <CheckboxField
                  name="minMaxZoomAlertOnToggleOnly"
                  control={control}
                  labelKey="layers.minMaxZoomAlertOnToggleOnly"
                  helpKey="layers.help.minMaxZoomAlertOnToggleOnly"
                />
              </FormGroup>
            </FormFieldRow>
          </SettingsSearchField>
          {(isWmtsLayer || isWmsLayer) && (
            <>
              <SettingsSearchField
                labelKeys={["layers.legend"]}
                fields={["legendUrl"]}
                synonyms={["teckenförklaring", "legend"]}
                {...search}
              >
                <FormFieldRow>
                  <FileUrlField
                    labelKey="layers.legend"
                    helpKey="layers.help.legend"
                    registration={register("legendUrl")}
                    onFile={(name) =>
                      setValue("legendUrl", name, { shouldDirty: true })
                    }
                  />
                </FormFieldRow>
              </SettingsSearchField>
              <SettingsSearchField
                labelKeys={["layers.legendIcon"]}
                fields={["legendIconUrl"]}
                synonyms={["teckenförklaringsikon", "legendIcon"]}
                {...search}
              >
                <FormFieldRow>
                  <FileUrlField
                    labelKey="layers.legendIcon"
                    helpKey="layers.help.legendIcon"
                    registration={register("legendIconUrl")}
                    onFile={(name) =>
                      setValue("legendIconUrl", name, { shouldDirty: true })
                    }
                  />
                </FormFieldRow>
              </SettingsSearchField>
              {legendPreview && (
                <FormFieldRow newRow>
                  <LegendPreview src={legendPreview} source={legendSource} />
                </FormFieldRow>
              )}
            </>
          )}
        </FormFieldGrid>
      </FormPanel>
    </SearchablePanel>
  );
}
