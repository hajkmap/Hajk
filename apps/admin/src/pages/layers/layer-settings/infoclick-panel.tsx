import {
  Alert,
  Checkbox,
  CircularProgress,
  FormControlLabel,
  FormGroup,
} from "@mui/material";
import {
  Controller,
  useWatch,
  type Control,
  type FieldValues,
  type UseFormRegister,
} from "react-hook-form";
import { useQueries } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import type { Service } from "../../../api/services";
import { fetchDescribeFeatureType } from "../../../api/services/describe-feature-type";
import {
  FieldLabelAbove,
  TextFieldWithHelp,
} from "../../../components/form-components/field-label-with-help";
import FormFieldGrid, {
  FormFieldRow,
} from "../../../components/form-components/form-field-grid";
import FormPanel from "../../../components/form-components/form-panel";
import { SettingsSearchField } from "../../../components/form-components/searchable-field";
import SearchablePanel from "../../../components/form-components/searchable-panel";
import { useSettingsSearchLabels } from "../../../hooks/use-settings-search-labels";
import FeatureInfoDesigner from "../feature-info/feature-info-designer";
import type {
  InfoClickTarget,
  SublayersInfo,
} from "../feature-info/infoclick-target";
import SublayerInfoClickSettings from "../feature-info/sublayer-infoclick-settings";
import {
  hasBlockingIssues,
  validateTemplate,
} from "../feature-info/template-validation";
import { useLayerFieldLabels } from "../use-layer-field-labels";
import LegendPreview, {
  type LegendSource,
} from "../components/legend-preview";
import AttributeField from "./attribute-field";
import InfoClickFormatSort from "./infoclick-format-sort";
import type { SettingsSearchProps } from "./settings-search-props";

interface InfoClickPanelProps {
  control: Control<FieldValues>;
  register: UseFormRegister<FieldValues>;
  search: SettingsSearchProps;
  target: InfoClickTarget | undefined;
  service: Service | undefined;
  serviceLoading: boolean;
  layerName: string;
  isSearchLayer: boolean;
  isVectorLayer: boolean;
  typeNames: string[];
  serverNotQueryable: string[];
  savedSublayersInfo: SublayersInfo;
  savedInfoboxDefinition: string;
  onOpenSublayerSettings: (sublayer: string) => void;
}

export default function InfoClickPanel({
  control,
  register,
  search,
  target,
  service,
  serviceLoading,
  layerName,
  isSearchLayer,
  isVectorLayer,
  typeNames,
  serverNotQueryable,
  savedSublayersInfo,
  savedInfoboxDefinition,
  onOpenSublayerSettings,
}: InfoClickPanelProps) {
  const { t } = useTranslation();
  const settingsSearchLabels = useSettingsSearchLabels();
  const { fieldLabel } = useLayerFieldLabels();
  const infoClickActive = useWatch({ control, name: "infoClickActive" }) as
    | boolean
    | undefined;
  const displayFields = useWatch({
    control,
    name: "infoClickSettings.displayFields",
  }) as string | undefined;
  const serviceUrl = service?.url ?? "";
  const isLayerTarget = target === "layer";
  const attributeQueries = useQueries({
    queries: [...new Set(typeNames.filter(Boolean))].map((typeName) => ({
      queryKey: ["describeFeatureType", serviceUrl, typeName],
      queryFn: () => fetchDescribeFeatureType(serviceUrl, typeName),
      enabled: Boolean(serviceUrl && typeName),
    })),
  });
  const attributesListedEmpty = attributeQueries.some(
    (query) => query.isSuccess && query.data.length === 0,
  );
  const legendUrl = String(
    useWatch({ control, name: "legendUrl" }) ?? "",
  ).trim();
  const legendIcon = String(
    useWatch({ control, name: "legendIconUrl" }) ?? "",
  ).trim();
  const legendSource: LegendSource = legendIcon ? "icon" : "custom";
  const legendPreview = legendIcon || legendUrl;

  return (
    <SearchablePanel
      panelTitleKeywords={settingsSearchLabels("common.infoclick")}
      keywords={[
        ...settingsSearchLabels(
          "common.infoclick",
          "layers.infobox",
          "layers.infoClickIcon",
          "layers.infoClickActive",
          "layers.legend",
          "layers.legendIcon",
          "layers.sortByAttribute",
          "layers.infoClickFormat",
          "layers.infoClickSortMethod",
        ),
        "infoclick",
        "infoklick",
        "infobox",
        "ikon",
        "icon",
        "sortering",
        "sort",
        "format",
        "teckenförklaring",
        "legend",
        "infoklickbar",
      ]}
      fields={[
        "infoClickSettings.definition",
        "infoClickSettings.icon",
        "infoClickSettings.sortProperty",
        "infoClickSettings.format",
        "infoClickSettings.sortMethod",
        "infoClickActive",
        "legendUrl",
        "legendIconUrl",
        "infoClickSettings.displayFields",
        "infoClickSettings.secondaryLabelFields",
        "infoClickSettings.shortDisplayFields",
      ]}
      {...search}
    >
      <FormPanel title={t("common.infoclick")}>
        {target === undefined ? (
          serviceLoading && <CircularProgress size={24} />
        ) : target === "unsupported" ? (
          <Alert severity="info">
            {t("layers.featureInfo.unsupported", {
              type: service?.type ?? "",
            })}
          </Alert>
        ) : (
          <FormFieldGrid>
            <FormFieldRow fullWidth>
              <Alert severity="info" variant="outlined">
                {t(
                  target === "sublayers"
                    ? typeNames.length > 1
                      ? "layers.featureInfo.howItWorksWms"
                      : "layers.featureInfo.howItWorksWmsSingle"
                    : isSearchLayer
                      ? "layers.featureInfo.howItWorksSearch"
                      : "layers.featureInfo.howItWorksWmsSingle",
                )}
                {attributesListedEmpty &&
                  ` ${t("layers.featureInfo.attributesMayBeMissing")}`}
              </Alert>
            </FormFieldRow>
            {target === "sublayers" && (
              <SettingsSearchField
                labelKeys={["layers.infobox", "common.infoclick"]}
                fields={["infoClickSettings.options"]}
                synonyms={["infoklick", "inforuta", "mall"]}
                {...search}
              >
                <FormFieldRow fullWidth>
                  <Controller
                    name="infoClickSettings.options"
                    control={control}
                    rules={{
                      validate: (value: SublayersInfo | undefined) =>
                        Object.entries(value ?? {}).every(
                          ([name, info]) =>
                            info.definition ===
                              (savedSublayersInfo[name]?.definition ?? "") ||
                            !hasBlockingIssues(validateTemplate(info.definition)),
                        ),
                    }}
                    render={({ field }) => (
                      <SublayerInfoClickSettings
                        value={(field.value as SublayersInfo | undefined) ?? {}}
                        onChange={field.onChange}
                        sublayers={typeNames}
                        serverNotQueryable={serverNotQueryable}
                        serviceUrl={serviceUrl}
                        layerName={layerName}
                        unusedLayerTemplate={savedInfoboxDefinition}
                        onOpenSublayerSettings={onOpenSublayerSettings}
                      />
                    )}
                  />
                </FormFieldRow>
              </SettingsSearchField>
            )}
            {isLayerTarget && (
              <SettingsSearchField
                labelKeys={["layers.infoClickActive"]}
                fields={["infoClickActive"]}
                synonyms={["infoklickbar", "queryable"]}
                {...search}
              >
                <FormFieldRow>
                  <FormGroup>
                    <Controller
                      name="infoClickActive"
                      control={control}
                      render={({ field }) => (
                        <FormControlLabel
                          control={
                            <Checkbox
                              checked={field.value === true}
                              onChange={(e) => field.onChange(e.target.checked)}
                            />
                          }
                          label={fieldLabel(
                            "layers.infoClickActive",
                            "layers.help.infoClickActive",
                          )}
                        />
                      )}
                    />
                  </FormGroup>
                </FormFieldRow>
              </SettingsSearchField>
            )}
            {isLayerTarget && infoClickActive === false && (
              <FormFieldRow fullWidth>
                <Alert severity="info">
                  {t("layers.featureInfo.sublayerNotQueryable", {
                    name: layerName,
                  })}
                </Alert>
              </FormFieldRow>
            )}
            {isLayerTarget && (
              <SettingsSearchField
                labelKeys={["layers.infobox"]}
                fields={["infoClickSettings.definition"]}
                {...search}
              >
                <FormFieldRow fullWidth>
                  <FieldLabelAbove
                    htmlFor="infoClickSettings.definition"
                    label={t("layers.infobox")}
                    help={t("layers.help.infobox")}
                  />
                  <Controller
                    name="infoClickSettings.definition"
                    control={control}
                    rules={{
                      validate: (value: string | undefined) =>
                        (value ?? "") === savedInfoboxDefinition ||
                        !hasBlockingIssues(validateTemplate(value ?? "")),
                    }}
                    render={({ field }) => (
                      <FeatureInfoDesigner
                        inputId="infoClickSettings.definition"
                        value={(field.value as string | undefined) ?? ""}
                        onChange={field.onChange}
                        serviceUrl={serviceUrl}
                        typeNames={typeNames}
                        caption={layerName}
                        displayFields={displayFields ?? ""}
                      />
                    )}
                  />
                </FormFieldRow>
              </SettingsSearchField>
            )}
            {isLayerTarget && !isSearchLayer && (
              <SettingsSearchField
                labelKeys={["layers.infoClickIcon"]}
                fields={["infoClickSettings.icon"]}
                synonyms={["ikon", "icon"]}
                {...search}
              >
                <FormFieldRow>
                  <TextFieldWithHelp
                    labelKey="layers.infoClickIcon"
                    helpKey="layers.help.infoClickIcon"
                    fullWidth
                    {...register("infoClickSettings.icon")}
                  />
                </FormFieldRow>
              </SettingsSearchField>
            )}
            {isLayerTarget && (
              <>
                <SettingsSearchField
                  labelKeys={["layers.displayFieldInResultList"]}
                  fields={["infoClickSettings.displayFields"]}
                  synonyms={["huvudvisningsfält", "displayFields"]}
                  {...search}
                >
                  <FormFieldRow>
                    <AttributeField
                      name="infoClickSettings.displayFields"
                      control={control}
                      labelKey="layers.displayFieldInResultList"
                      helpKey="layers.help.primaryDisplayFields"
                      serviceUrl={serviceUrl}
                      typeNames={typeNames}
                    />
                  </FormFieldRow>
                </SettingsSearchField>
                <SettingsSearchField
                  labelKeys={["layers.secondaryDisplayFieldInResultList"]}
                  fields={["infoClickSettings.secondaryLabelFields"]}
                  synonyms={["sekundära", "secondaryLabelFields"]}
                  {...search}
                >
                  <FormFieldRow>
                    <AttributeField
                      name="infoClickSettings.secondaryLabelFields"
                      control={control}
                      labelKey="layers.secondaryDisplayFieldInResultList"
                      helpKey="layers.help.secondaryDisplayFields"
                      serviceUrl={serviceUrl}
                      typeNames={typeNames}
                    />
                  </FormFieldRow>
                </SettingsSearchField>
                <SettingsSearchField
                  labelKeys={["layers.shortDisplayField"]}
                  fields={["infoClickSettings.shortDisplayFields"]}
                  synonyms={["visningsfält i kartan", "shortDisplayFields"]}
                  {...search}
                >
                  <FormFieldRow>
                    <AttributeField
                      name="infoClickSettings.shortDisplayFields"
                      control={control}
                      labelKey="layers.shortDisplayField"
                      helpKey="layers.help.shortDisplayFields"
                      serviceUrl={serviceUrl}
                      typeNames={typeNames}
                    />
                  </FormFieldRow>
                </SettingsSearchField>
                {!isSearchLayer && (
                  <>
                    <SettingsSearchField
                      labelKeys={["layers.legend"]}
                      fields={["legendUrl"]}
                      synonyms={["teckenförklaring", "legend"]}
                      {...search}
                    >
                      <FormFieldRow>
                        <TextFieldWithHelp
                          labelKey="layers.legend"
                          helpKey="layers.help.legend"
                          fullWidth
                          {...register("legendUrl")}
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
                        <TextFieldWithHelp
                          labelKey="layers.legendIcon"
                          helpKey="layers.help.legendIcon"
                          fullWidth
                          {...register("legendIconUrl")}
                        />
                      </FormFieldRow>
                    </SettingsSearchField>
                    {legendPreview && (
                      <FormFieldRow>
                        <LegendPreview
                          src={legendPreview}
                          source={legendSource}
                        />
                      </FormFieldRow>
                    )}
                  </>
                )}
              </>
            )}
            {!isSearchLayer && !isVectorLayer && (
              <InfoClickFormatSort
                control={control}
                register={register}
                search={search}
                showFormat={target === "sublayers"}
              />
            )}
          </FormFieldGrid>
        )}
      </FormPanel>
    </SearchablePanel>
  );
}
