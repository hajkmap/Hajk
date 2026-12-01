import { FormGroup, MenuItem } from "@mui/material";
import {
  Controller,
  type Control,
  type FieldValues,
  type UseFormRegister,
} from "react-hook-form";
import { useTranslation } from "react-i18next";
import { infoClickFormat, sortType } from "../../../api/layers";
import {
  SelectWithHelp,
  TextFieldWithHelp,
} from "../../../components/form-components/field-label-with-help";
import FormAccordion from "../../../components/form-components/form-accordion";
import FormFieldGrid, {
  FormFieldRow,
} from "../../../components/form-components/form-field-grid";
import { SettingsSearchField } from "../../../components/form-components/searchable-field";
import CheckboxField from "./checkbox-field";
import type { SettingsSearchProps } from "./settings-search-props";

interface InfoClickFormatSortProps {
  control: Control<FieldValues>;
  register: UseFormRegister<FieldValues>;
  search: SettingsSearchProps;
  showFormat: boolean;
}

export default function InfoClickFormatSort({
  control,
  register,
  search,
  showFormat,
}: InfoClickFormatSortProps) {
  const { t } = useTranslation();

  return (
    <FormAccordion title={t("layers.featureInfo.formatAndSort")} bordered>
      <FormFieldGrid>
        {showFormat && (
          <SettingsSearchField
            labelKeys={["layers.infoClickFormat"]}
            fields={["infoClickSettings.format"]}
            {...search}
          >
            <FormFieldRow>
              <Controller
                name="infoClickSettings.format"
                control={control}
                render={({ field }) => (
                  <SelectWithHelp
                    labelKey="layers.infoClickFormat"
                    helpKey="layers.help.infoClickFormat"
                    {...field}
                    value={(field.value as string) ?? ""}
                  >
                    {infoClickFormat.map((format) => (
                      <MenuItem key={format.value} value={format.value}>
                        {format.title}
                      </MenuItem>
                    ))}
                  </SelectWithHelp>
                )}
              />
            </FormFieldRow>
          </SettingsSearchField>
        )}
        <SettingsSearchField
          labelKeys={["layers.sortByAttribute"]}
          fields={["infoClickSettings.sortProperty"]}
          synonyms={["sortering", "sort"]}
          {...search}
        >
          <FormFieldRow>
            <TextFieldWithHelp
              labelKey="layers.sortByAttribute"
              helpKey="layers.help.sortByAttribute"
              fullWidth
              {...register("infoClickSettings.sortProperty")}
            />
          </FormFieldRow>
        </SettingsSearchField>
        <SettingsSearchField
          labelKeys={["layers.infoClickSortMethod"]}
          fields={["infoClickSettings.sortMethod"]}
          {...search}
        >
          <FormFieldRow>
            <Controller
              name="infoClickSettings.sortMethod"
              control={control}
              render={({ field }) => (
                <SelectWithHelp
                  labelKey="layers.infoClickSortMethod"
                  helpKey="layers.help.infoClickSortMethod"
                  {...field}
                  value={(field.value as string) ?? ""}
                >
                  {sortType.map((type) => (
                    <MenuItem key={type.value} value={type.value}>
                      {type.title}
                    </MenuItem>
                  ))}
                </SelectWithHelp>
              )}
            />
          </FormFieldRow>
        </SettingsSearchField>
        <SettingsSearchField
          labelKeys={["layers.sortDescending"]}
          fields={["infoClickSettings.sortDescending"]}
          synonyms={["sortering", "sort"]}
          {...search}
        >
          <FormFieldRow>
            <FormGroup>
              <CheckboxField
                name="infoClickSettings.sortDescending"
                control={control}
                labelKey="layers.sortDescending"
                helpKey="layers.help.sortDescending"
              />
            </FormGroup>
          </FormFieldRow>
        </SettingsSearchField>
      </FormFieldGrid>
    </FormAccordion>
  );
}
