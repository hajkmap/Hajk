import { FormGroup } from "@mui/material";
import {
  useWatch,
  type Control,
  type FieldValues,
  type UseFormRegister,
} from "react-hook-form";
import { useTranslation } from "react-i18next";
import { TextFieldWithHelp } from "../../../components/form-components/field-label-with-help";
import FormFieldGrid, {
  FormFieldRow,
} from "../../../components/form-components/form-field-grid";
import FormPanel from "../../../components/form-components/form-panel";
import { SettingsSearchField } from "../../../components/form-components/searchable-field";
import SearchablePanel from "../../../components/form-components/searchable-panel";
import { useSettingsSearchLabels } from "../../../hooks/use-settings-search-labels";
import CheckboxField from "./checkbox-field";
import type { SettingsSearchProps } from "./settings-search-props";

interface WmsRequestPanelProps {
  control: Control<FieldValues>;
  register: UseFormRegister<FieldValues>;
  search: SettingsSearchProps;
}

export default function WmsRequestPanel({
  control,
  register,
  search,
}: WmsRequestPanelProps) {
  const { t } = useTranslation();
  const settingsSearchLabels = useSettingsSearchLabels();
  const singleTile = useWatch({ control, name: "singleTile" }) as
    | boolean
    | undefined;

  return (
    <SearchablePanel
      panelTitleKeywords={settingsSearchLabels("services.settings.request")}
      keywords={[
        ...settingsSearchLabels(
          "layers.hidpi",
          "layers.tiled",
          "layers.singleTile",
          "layers.geoWebCache",
          "layers.customRatio",
        ),
        "förfrågan",
        "request",
        "hidpi",
        "tiled",
      ]}
      fields={[
        "hidpi",
        "tiled",
        "singleTile",
        "options.geoWebCache",
        "customRatio",
      ]}
      {...search}
    >
      <FormPanel title={t("services.settings.request")}>
        <FormFieldGrid>
          <SettingsSearchField
            labelKeys={[
              "layers.hidpi",
              "layers.tiled",
              "layers.singleTile",
              "layers.geoWebCache",
            ]}
            fields={["hidpi", "tiled", "singleTile", "options.geoWebCache"]}
            synonyms={["hidpi", "tiled", "geoWebCache", "gwc"]}
            {...search}
          >
            <FormFieldRow>
              <FormGroup>
                <CheckboxField
                  name="hidpi"
                  control={control}
                  labelKey="layers.hidpi"
                  helpKey="layers.help.hidpi"
                />
                <CheckboxField
                  name="tiled"
                  control={control}
                  labelKey="layers.tiled"
                  helpKey="layers.help.tiled"
                />
                <CheckboxField
                  name="singleTile"
                  control={control}
                  labelKey="layers.singleTile"
                  helpKey="layers.help.singleTile"
                />
                <CheckboxField
                  name="options.geoWebCache"
                  control={control}
                  labelKey="layers.geoWebCache"
                  helpKey="layers.help.geoWebCache"
                />
              </FormGroup>
            </FormFieldRow>
          </SettingsSearchField>
          {singleTile ? (
            <SettingsSearchField
              labelKeys={["layers.customRatio"]}
              fields={["customRatio"]}
              {...search}
            >
              <FormFieldRow>
                <TextFieldWithHelp
                  labelKey="layers.customRatio"
                  helpKey="layers.help.customRatio"
                  fullWidth
                  type="number"
                  slotProps={{
                    htmlInput: { step: 1 },
                  }}
                  {...register("customRatio")}
                />
              </FormFieldRow>
            </SettingsSearchField>
          ) : null}
        </FormFieldGrid>
      </FormPanel>
    </SearchablePanel>
  );
}
