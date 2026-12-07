import { FormGroup } from "@mui/material";
import type {
  Control,
  FieldErrors,
  FieldValues,
  UseFormGetValues,
  UseFormRegister,
  UseFormSetValue,
} from "react-hook-form";
import { useTranslation } from "react-i18next";
import type { Layer } from "../../../api/layers";
import { TextFieldWithHelp } from "../../../components/form-components/field-label-with-help";
import FormFieldGrid, {
  FormFieldRow,
} from "../../../components/form-components/form-field-grid";
import FormPanel from "../../../components/form-components/form-panel";
import { SettingsSearchField } from "../../../components/form-components/searchable-field";
import SearchablePanel from "../../../components/form-components/searchable-panel";
import type { UndoControls } from "../../../components/undo/use-undo-stack";
import { useSettingsSearchLabels } from "../../../hooks/use-settings-search-labels";
import VectorLayerSettings from "../components/vector-layer-settings";
import WmtsLayerSettings from "../components/wmts-layer-settings";
import CheckboxField from "./checkbox-field";
import CustomDpiPanel from "./custom-dpi-panel";
import DisplaySettingsPanel from "./display-settings-panel";
import type { SettingsSearchProps } from "./settings-search-props";
import WmsRequestPanel from "./wms-request-panel";

interface DisplayTabProps {
  control: Control<FieldValues>;
  register: UseFormRegister<FieldValues>;
  setValue: UseFormSetValue<FieldValues>;
  getValues: UseFormGetValues<FieldValues>;
  errors: FieldErrors<FieldValues>;
  search: SettingsSearchProps;
  layer: Layer;
  serviceUrl: string;
  styles: { name: string }[] | undefined;
  isWmtsLayer: boolean;
  isVectorLayer: boolean;
  isWmsLayer: boolean;
  showWmsDisplayOptions: boolean;
  showDisplayRequestOptions: boolean;
  legendLayerName?: string;
  undo: UndoControls;
}

export default function DisplayTab({
  control,
  register,
  setValue,
  getValues,
  errors,
  search,
  layer,
  serviceUrl,
  styles,
  isWmtsLayer,
  isVectorLayer,
  isWmsLayer,
  showWmsDisplayOptions,
  showDisplayRequestOptions,
  legendLayerName = "",
  undo,
}: DisplayTabProps) {
  const { t } = useTranslation();
  const settingsSearchLabels = useSettingsSearchLabels();

  return (
    <>
      {isWmtsLayer && (
        <WmtsLayerSettings
          key={`${layer.id}:${layer.lastSavedDate ?? ""}`}
          control={control}
          register={register}
          setValue={setValue}
          getValues={getValues}
          serviceUrl={serviceUrl}
          {...search}
          undo={undo}
        />
      )}
      {isVectorLayer && (
        <VectorLayerSettings control={control} register={register} {...search} />
      )}
      {showWmsDisplayOptions && (
        <WmsRequestPanel control={control} register={register} search={search} />
      )}
      {showWmsDisplayOptions && <CustomDpiPanel control={control} search={search} />}

      <DisplaySettingsPanel
        control={control}
        register={register}
        setValue={setValue}
        errors={errors}
        search={search}
        styles={styles}
        isWmtsLayer={isWmtsLayer}
        isVectorLayer={isVectorLayer}
        isWmsLayer={isWmsLayer}
        showWmsDisplayOptions={showWmsDisplayOptions}
        serviceUrl={serviceUrl}
        legendLayerName={legendLayerName}
      />

      {showDisplayRequestOptions && (
        <SearchablePanel
          panelTitleKeywords={settingsSearchLabels("layers.timeSlider")}
          keywords={[
            ...settingsSearchLabels(
              "layers.timeSlider",
              "layers.timeSliderVisible",
              "layers.timeSliderStart",
              "layers.timeSliderEnd",
            ),
            "tidsreglage",
            "slider",
          ]}
          fields={["timeSliderVisible", "timeSliderStart", "timeSliderEnd"]}
          {...search}
        >
          <FormPanel title={t("layers.timeSlider")}>
            <FormFieldGrid>
              <SettingsSearchField
                labelKeys={["layers.timeSliderVisible"]}
                fields={["timeSliderVisible"]}
                synonyms={["tidsreglage synlig", "visible"]}
                {...search}
              >
                <FormFieldRow>
                  <FormGroup>
                    <CheckboxField
                      name="timeSliderVisible"
                      control={control}
                      labelKey="layers.timeSliderVisible"
                      helpKey="layers.help.timeSliderVisible"
                    />
                  </FormGroup>
                </FormFieldRow>
              </SettingsSearchField>
              <SettingsSearchField
                labelKeys={["layers.timeSliderStart"]}
                fields={["timeSliderStart"]}
                {...search}
              >
                <FormFieldRow>
                  <TextFieldWithHelp
                    labelKey="layers.timeSliderStart"
                    helpKey="layers.help.timeSliderStart"
                    fullWidth
                    {...register("timeSliderStart")}
                  />
                </FormFieldRow>
              </SettingsSearchField>
              <SettingsSearchField
                labelKeys={["layers.timeSliderEnd"]}
                fields={["timeSliderEnd"]}
                {...search}
              >
                <FormFieldRow>
                  <TextFieldWithHelp
                    labelKey="layers.timeSliderEnd"
                    helpKey="layers.help.timeSliderEnd"
                    fullWidth
                    {...register("timeSliderEnd")}
                  />
                </FormFieldRow>
              </SettingsSearchField>
            </FormFieldGrid>
          </FormPanel>
        </SearchablePanel>
      )}

      {showDisplayRequestOptions && (
        <SearchablePanel
          panelTitleKeywords={settingsSearchLabels("layers.layerSwitcher")}
          keywords={[
            ...settingsSearchLabels(
              "layers.layerSwitcher",
              "layers.hideExpandArrow",
            ),
            "layerswitcher",
          ]}
          fields={["hideExpandArrow"]}
          {...search}
        >
          <FormPanel title={t("layers.layerSwitcher")}>
            <FormFieldGrid>
              <SettingsSearchField
                labelKeys={["layers.hideExpandArrow"]}
                fields={["hideExpandArrow"]}
                synonyms={["expand", "pil", "arrow"]}
                {...search}
              >
                <FormFieldRow>
                  <FormGroup>
                    <CheckboxField
                      name="hideExpandArrow"
                      control={control}
                      labelKey="layers.hideExpandArrow"
                      helpKey="layers.help.hideExpandArrow"
                    />
                  </FormGroup>
                </FormFieldRow>
              </SettingsSearchField>
            </FormFieldGrid>
          </FormPanel>
        </SearchablePanel>
      )}
    </>
  );
}
