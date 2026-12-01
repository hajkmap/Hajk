import { Box, MenuItem, TextField } from "@mui/material";
import {
  Controller,
  type Control,
  type FieldValues,
  type UseFormRegister,
} from "react-hook-form";
import { useTranslation } from "react-i18next";
import { searchOutputFormat } from "../../../api/layers";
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
import AttributeField from "./attribute-field";
import type { SettingsSearchProps } from "./settings-search-props";

interface SearchSettingsPanelProps {
  control: Control<FieldValues>;
  register: UseFormRegister<FieldValues>;
  search: SettingsSearchProps;
  serviceUrl: string;
  typeNames: string[];
}

export default function SearchSettingsPanel({
  control,
  register,
  search,
  serviceUrl,
  typeNames,
}: SearchSettingsPanelProps) {
  const { t } = useTranslation();
  const settingsSearchLabels = useSettingsSearchLabels();

  return (
    <SearchablePanel
      panelTitleKeywords={settingsSearchLabels("layers.settings.searchSettings")}
      keywords={[
        ...settingsSearchLabels(
          "layers.settings.searchSettings",
          "layers.searchSettings.aliasDict",
          "layers.searchSettings.searchFields",
          "layers.searchSettings.outputFormat",
          "layers.searchSettings.geometryField",
        ),
        "sök",
        "search",
        "fält",
        "fields",
        "geometri",
        "geometry",
        "format",
      ]}
      fields={[
        "searchSettings.aliasDict",
        "searchSettings.searchFields",
        "searchSettings.outputFormat",
        "searchSettings.geometryField",
      ]}
      {...search}
    >
      <FormPanel title={t("layers.settings.searchSettings")}>
        <FormFieldGrid>
          <SettingsSearchField
            labelKeys={["layers.searchSettings.aliasDict"]}
            fields={["searchSettings.aliasDict"]}
            synonyms={["attributmappning", "alias"]}
            {...search}
          >
            <FormFieldRow fullWidth>
              <TextFieldWithHelp
                labelKey="layers.searchSettings.aliasDict"
                helpKey="layers.help.aliasDict"
                fullWidth
                multiline
                rows={3}
                {...register("searchSettings.aliasDict")}
              />
            </FormFieldRow>
          </SettingsSearchField>
          <SettingsSearchField
            labelKeys={["layers.searchSettings.searchFields"]}
            fields={["searchSettings.searchFields"]}
            {...search}
          >
            <FormFieldRow>
              <AttributeField
                name="searchSettings.searchFields"
                control={control}
                labelKey="layers.searchSettings.searchFields"
                helpKey="layers.help.searchFields"
                serviceUrl={serviceUrl}
                typeNames={typeNames}
              />
            </FormFieldRow>
          </SettingsSearchField>
          <SettingsSearchField
            labelKeys={["layers.searchSettings.outputFormat"]}
            fields={["searchSettings.outputFormat"]}
            {...search}
          >
            <FormFieldRow>
              <Box>
                <FieldLabelAbove
                  htmlFor="searchSettings-outputFormat"
                  label={t("layers.searchSettings.outputFormat")}
                  help={String(t("layers.help.searchOutputFormat"))}
                />
                <Controller
                  name="searchSettings.outputFormat"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      id="searchSettings-outputFormat"
                      select
                      fullWidth
                      value={(field.value as string) ?? ""}
                      onChange={field.onChange}
                      onBlur={field.onBlur}
                      name={field.name}
                      inputRef={field.ref}
                    >
                      {searchOutputFormat.map((format) => (
                        <MenuItem key={format} value={format}>
                          {format}
                        </MenuItem>
                      ))}
                      {typeof field.value === "string" &&
                        field.value !== "" &&
                        !searchOutputFormat.includes(field.value) && (
                          <MenuItem value={field.value}>{field.value}</MenuItem>
                        )}
                    </TextField>
                  )}
                />
              </Box>
            </FormFieldRow>
          </SettingsSearchField>
          <SettingsSearchField
            labelKeys={["layers.searchSettings.geometryField"]}
            fields={["searchSettings.geometryField"]}
            {...search}
          >
            <FormFieldRow>
              <TextFieldWithHelp
                labelKey="layers.searchSettings.geometryField"
                helpKey="layers.help.geometryField"
                fullWidth
                {...register("searchSettings.geometryField")}
              />
            </FormFieldRow>
          </SettingsSearchField>
        </FormFieldGrid>
      </FormPanel>
    </SearchablePanel>
  );
}
