import { FormGroup } from "@mui/material";
import type {
  Control,
  FieldValues,
  UseFormRegister,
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

interface MetadataTabProps {
  control: Control<FieldValues>;
  register: UseFormRegister<FieldValues>;
  search: SettingsSearchProps;
}

const TEXT_FIELDS: {
  name: string;
  labelKey: string;
  helpKey: string;
  rows?: number;
}[] = [
  {
    name: "metadata.title",
    labelKey: "layers.metadata.title",
    helpKey: "layers.help.metadataTitle",
  },
  {
    name: "metadata.owner",
    labelKey: "layers.metadata.owner",
    helpKey: "layers.help.metadataOwner",
  },
  {
    name: "metadata.description",
    labelKey: "layers.metadata.description",
    helpKey: "layers.help.metadataDescription",
    rows: 6,
  },
  {
    name: "metadata.urlTitle",
    labelKey: "layers.metadata.urlTitle",
    helpKey: "layers.help.metadataUrlTitle",
  },
  {
    name: "metadata.url",
    labelKey: "layers.metadata.url",
    helpKey: "layers.help.metadataUrl",
  },
  {
    name: "metadata.urlOpenData",
    labelKey: "layers.metadata.urlOpenData",
    helpKey: "layers.help.metadataUrlOpenData",
  },
  {
    name: "options.layerDisplayDescription",
    labelKey: "layers.layerDisplayDescription",
    helpKey: "layers.help.layerDisplayDescription",
    rows: 3,
  },
];

export default function MetadataTab({
  control,
  register,
  search,
}: MetadataTabProps) {
  const { t } = useTranslation();
  const settingsSearchLabels = useSettingsSearchLabels();

  return (
    <SearchablePanel
      panelTitleKeywords={settingsSearchLabels("layers.metadataTab")}
      keywords={[
        ...settingsSearchLabels(
          "layers.metadataTab",
          "layers.showMetadata",
          "layers.showAttributeTableButton",
          "layers.metadata.title",
          "layers.metadata.owner",
          "layers.metadata.description",
          "layers.metadata.urlTitle",
          "layers.metadata.url",
          "layers.metadata.urlOpenData",
          "layers.layerDisplayDescription",
        ),
        "metadata",
        "ägare",
        "owner",
        "beskrivning",
        "description",
        "url",
        "attribut",
        "attribute",
        "tabell",
      ]}
      fields={[
        "showMetadata",
        "options.showAttributeTableButton",
        "metadata.title",
        "metadata.owner",
        "metadata.description",
        "metadata.url",
        "metadata.urlTitle",
        "metadata.urlOpenData",
        "options.layerDisplayDescription",
      ]}
      {...search}
    >
      <FormPanel title={t("layers.metadataTab")}>
        <FormFieldGrid>
          <SettingsSearchField
            labelKeys={[
              "layers.showMetadata",
              "layers.showAttributeTableButton",
            ]}
            fields={["showMetadata", "options.showAttributeTableButton"]}
            synonyms={["attributtabell", "attribute table"]}
            {...search}
          >
            <FormFieldRow>
              <FormGroup>
                <CheckboxField
                  name="showMetadata"
                  control={control}
                  labelKey="layers.showMetadata"
                  helpKey="layers.help.showMetadata"
                />
                <CheckboxField
                  name="options.showAttributeTableButton"
                  control={control}
                  labelKey="layers.showAttributeTableButton"
                  helpKey="layers.help.showAttributeTableButton"
                />
              </FormGroup>
            </FormFieldRow>
          </SettingsSearchField>
          {TEXT_FIELDS.map(({ name, labelKey, helpKey, rows }) => (
            <SettingsSearchField
              key={name}
              labelKeys={[labelKey]}
              fields={[name]}
              {...search}
            >
              <FormFieldRow>
                <TextFieldWithHelp
                  labelKey={labelKey}
                  helpKey={helpKey}
                  fullWidth
                  multiline={rows !== undefined}
                  rows={rows}
                  {...register(name)}
                />
              </FormFieldRow>
            </SettingsSearchField>
          ))}
        </FormFieldGrid>
      </FormPanel>
    </SearchablePanel>
  );
}
