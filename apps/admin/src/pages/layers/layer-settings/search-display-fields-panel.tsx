import type { UseFormRegister, FieldValues } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { TextFieldWithHelp } from "../../../components/form-components/field-label-with-help";
import FormFieldGrid, {
  FormFieldRow,
} from "../../../components/form-components/form-field-grid";
import FormPanel from "../../../components/form-components/form-panel";
import { SettingsSearchField } from "../../../components/form-components/searchable-field";
import SearchablePanel from "../../../components/form-components/searchable-panel";
import { useSettingsSearchLabels } from "../../../hooks/use-settings-search-labels";
import type { SettingsSearchProps } from "./settings-search-props";

const DISPLAY_FIELDS = [
  {
    name: "searchSettings.primaryDisplayFields",
    labelKey: "layers.primaryDisplayFields",
    helpKey: "layers.help.primaryDisplayFields",
  },
  {
    name: "searchSettings.secondaryDisplayFields",
    labelKey: "layers.secondaryDisplayFields",
    helpKey: "layers.help.secondaryDisplayFields",
  },
  {
    name: "searchSettings.shortDisplayFields",
    labelKey: "layers.shortDisplayFields",
    helpKey: "layers.help.shortDisplayFields",
  },
];

interface SearchDisplayFieldsPanelProps {
  register: UseFormRegister<FieldValues>;
  search: SettingsSearchProps;
}

export default function SearchDisplayFieldsPanel({
  register,
  search,
}: SearchDisplayFieldsPanelProps) {
  const { t } = useTranslation();
  const settingsSearchLabels = useSettingsSearchLabels();

  return (
    <SearchablePanel
      panelTitleKeywords={settingsSearchLabels("layers.settings.displayFields")}
      keywords={[
        ...settingsSearchLabels(
          "layers.settings.displayFields",
          "layers.primaryDisplayFields",
          "layers.secondaryDisplayFields",
          "layers.shortDisplayFields",
        ),
        "visningsfält",
        "display",
      ]}
      fields={DISPLAY_FIELDS.map(({ name }) => name)}
      {...search}
    >
      <FormPanel title={t("layers.settings.displayFields")}>
        <FormFieldGrid>
          {DISPLAY_FIELDS.map(({ name, labelKey, helpKey }) => (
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
