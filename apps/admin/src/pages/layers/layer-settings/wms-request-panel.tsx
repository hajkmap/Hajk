import { FormGroup, MenuItem } from "@mui/material";
import {
  Controller,
  useWatch,
  type Control,
  type FieldValues,
  type UseFormRegister,
} from "react-hook-form";
import { useTranslation } from "react-i18next";
import {
  SelectWithHelp,
  TextFieldWithHelp,
} from "../../../components/form-components/field-label-with-help";
import { imageFormats } from "../../../api/layers/types";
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
          "layers.imageFormat",
          "layers.hidpi",
          "layers.tiled",
          "layers.singleTile",
          "layers.geoWebCache",
          "layers.customRatio",
        ),
        "förfrågan",
        "request",
        "bildformat",
        "image format",
        "hidpi",
        "tiled",
      ]}
      fields={[
        "imageFormat",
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
            labelKeys={["layers.imageFormat"]}
            fields={["imageFormat"]}
            synonyms={["bildformat", "image format", "format"]}
            {...search}
          >
            <FormFieldRow>
              <Controller
                name="imageFormat"
                control={control}
                render={({ field }) => {
                  const value = (field.value as string) ?? "";
                  // A format the list doesn't have (from older configs)
                  // stays selectable.
                  const options = imageFormats.some((f) => f.value === value)
                    ? imageFormats
                    : [...imageFormats, { title: value, value }];
                  return (
                    <SelectWithHelp
                      labelKey="layers.imageFormat"
                      helpKey="layers.help.imageFormat"
                      {...field}
                      value={value}
                    >
                      {options.map((f) => (
                        <MenuItem key={f.value} value={f.value}>
                          {f.title}
                        </MenuItem>
                      ))}
                    </SelectWithHelp>
                  );
                }}
              />
            </FormFieldRow>
          </SettingsSearchField>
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
