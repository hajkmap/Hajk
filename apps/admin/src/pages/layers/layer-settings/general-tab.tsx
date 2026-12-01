import { Alert, FormGroup, MenuItem, Typography } from "@mui/material";
import {
  Controller,
  type Control,
  type FieldErrors,
  type FieldValues,
  type UseFormRegister,
} from "react-hook-form";
import { useTranslation } from "react-i18next";
import type { Service } from "../../../api/services";
import type { Role } from "../../../api/users";
import AvailabilityStatus from "../../../components/availability/availability-status";
import VisibleForGroupsField from "../../../components/availability/visible-for-groups-field";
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
import UsedInMapsGrid from "../used-in-maps-grid";
import CheckboxField from "./checkbox-field";
import type { SettingsSearchProps } from "./settings-search-props";

interface GeneralTabProps {
  control: Control<FieldValues>;
  register: UseFormRegister<FieldValues>;
  errors: FieldErrors<FieldValues>;
  search: SettingsSearchProps;
  layerId: string | undefined;
  isSearchLayer: boolean;
  service: Service | undefined;
  services: Service[] | undefined;
  roles: Role[] | undefined;
}

export default function GeneralTab({
  control,
  register,
  errors,
  search,
  layerId,
  isSearchLayer,
  service,
  services,
  roles,
}: GeneralTabProps) {
  const { t } = useTranslation();
  const settingsSearchLabels = useSettingsSearchLabels();

  return (
    <>
      <SearchablePanel
        panelTitleKeywords={settingsSearchLabels("common.information")}
        keywords={[
          ...settingsSearchLabels(
            "common.name",
            "layers.common.service",
            "layers.internalName",
            "layers.copyRight",
            "map.description",
            "layers.keyword",
            "layers.category",
          ),
          "namn",
          "name",
          "tjänst",
          "intern",
          "beskrivning",
          "nyckelord",
          "kategori",
        ]}
        fields={[
          "name",
          "serviceId",
          "internalName",
          "description",
          "options.keyword",
          "options.category",
          "metadata.attribution",
        ]}
        {...search}
      >
        <FormPanel title={t("common.information")}>
          <FormFieldGrid>
            <SettingsSearchField
              labelKeys={["common.name"]}
              fields={["name"]}
              synonyms={["namn", "name"]}
              {...search}
            >
              <FormFieldRow>
                <TextFieldWithHelp
                  labelKey="common.name"
                  helpKey="layers.help.name"
                  fullWidth
                  {...register("name", {
                    required: `${t("common.required")}`,
                  })}
                  error={!!errors.name}
                  helperText={
                    (errors.name as unknown as { message?: string })?.message
                  }
                />
              </FormFieldRow>
            </SettingsSearchField>
            <SettingsSearchField
              labelKeys={["layers.internalName"]}
              fields={["internalName"]}
              synonyms={["intern", "internal"]}
              {...search}
            >
              <FormFieldRow>
                <TextFieldWithHelp
                  labelKey="layers.internalName"
                  helpKey="layers.help.internalName"
                  fullWidth
                  {...register("internalName")}
                />
              </FormFieldRow>
            </SettingsSearchField>
            <SettingsSearchField
              labelKeys={["layers.common.service"]}
              fields={["serviceId"]}
              synonyms={["tjänst", "service"]}
              {...search}
            >
              <FormFieldRow fullWidth>
                <Controller
                  name="serviceId"
                  control={control}
                  render={({ field }) => (
                    <SelectWithHelp
                      labelKey="layers.common.service"
                      helpKey="layers.help.service"
                      {...field}
                      value={(field.value as string) ?? ""}
                    >
                      {(services ?? []).map((service) => (
                        <MenuItem key={service.id} value={service.id}>
                          {service.name}({service.type})
                        </MenuItem>
                      ))}
                    </SelectWithHelp>
                  )}
                />
              </FormFieldRow>
              {service && (
                <FormFieldRow fullWidth>
                  <Alert severity="info" variant="outlined" sx={{ py: 0.5, mt: 1 }}>
                    <Typography variant="body2" component="span">
                      {t("layers.serviceConnectionSummary", {
                        type: service.type,
                        url: service.url,
                        version: service.version,
                        imageFormat: service.imageFormat,
                        projection: service.projection?.code ?? "—",
                      })}
                    </Typography>
                  </Alert>
                </FormFieldRow>
              )}
            </SettingsSearchField>
            <SettingsSearchField
              labelKeys={["layers.copyRight"]}
              fields={["metadata.attribution"]}
              {...search}
            >
              <FormFieldRow>
                <TextFieldWithHelp
                  labelKey="layers.copyRight"
                  helpKey="layers.help.attribution"
                  fullWidth
                  {...register("metadata.attribution")}
                />
              </FormFieldRow>
            </SettingsSearchField>
            {!isSearchLayer && (
              <>
                <SettingsSearchField
                  labelKeys={["layers.keyword"]}
                  fields={["options.keyword"]}
                  synonyms={["nyckelord", "keyword"]}
                  {...search}
                >
                  <FormFieldRow>
                    <TextFieldWithHelp
                      labelKey="layers.keyword"
                      helpKey="layers.help.keyword"
                      fullWidth
                      {...register("options.keyword")}
                    />
                  </FormFieldRow>
                </SettingsSearchField>
                <SettingsSearchField
                  labelKeys={["layers.category"]}
                  fields={["options.category"]}
                  synonyms={["kategori", "category"]}
                  {...search}
                >
                  <FormFieldRow>
                    <TextFieldWithHelp
                      labelKey="layers.category"
                      helpKey="layers.help.category"
                      fullWidth
                      {...register("options.category")}
                    />
                  </FormFieldRow>
                </SettingsSearchField>
              </>
            )}
            <SettingsSearchField
              labelKeys={["map.description"]}
              fields={["description"]}
              synonyms={["beskrivning", "description"]}
              {...search}
            >
              <FormFieldRow>
                <TextFieldWithHelp
                  labelKey="map.description"
                  helpKey="layers.help.description"
                  fullWidth
                  multiline
                  rows={3}
                  {...register("description")}
                />
              </FormFieldRow>
            </SettingsSearchField>
          </FormFieldGrid>
        </FormPanel>
      </SearchablePanel>

      <SearchablePanel
        panelTitleKeywords={settingsSearchLabels("layers.availability")}
        keywords={[
          ...settingsSearchLabels(
            "layers.available",
            "layers.availableFrom",
            "layers.availableUntil",
            "availability.visibleForGroups",
          ),
          "tillgänglig",
          "available",
          "publicera",
          "publish",
        ]}
        fields={[
          "options.visible",
          "options.visibleFrom",
          "options.visibleUntil",
          "visibleForGroups",
        ]}
        {...search}
      >
        <FormPanel title={t("layers.availability")}>
          <FormFieldGrid columns={2}>
            <SettingsSearchField
              labelKeys={["layers.available"]}
              fields={["options.visible"]}
              {...search}
            >
              <FormFieldRow fullWidth>
                <FormGroup>
                  <CheckboxField
                    name="options.visible"
                    control={control}
                    labelKey="layers.available"
                    helpKey="layers.help.available"
                  />
                </FormGroup>
              </FormFieldRow>
            </SettingsSearchField>
            <SettingsSearchField
              labelKeys={["layers.availableFrom"]}
              fields={["options.visibleFrom"]}
              {...search}
            >
              <FormFieldRow>
                <TextFieldWithHelp
                  labelKey="layers.availableFrom"
                  helpKey="layers.help.availableFrom"
                  type="datetime-local"
                  fullWidth
                  {...register("options.visibleFrom")}
                />
              </FormFieldRow>
            </SettingsSearchField>
            <SettingsSearchField
              labelKeys={["layers.availableUntil"]}
              fields={["options.visibleUntil"]}
              {...search}
            >
              <FormFieldRow>
                <TextFieldWithHelp
                  labelKey="layers.availableUntil"
                  helpKey="layers.help.availableUntil"
                  type="datetime-local"
                  fullWidth
                  {...register("options.visibleUntil")}
                />
              </FormFieldRow>
            </SettingsSearchField>
            <SettingsSearchField
              labelKeys={["availability.visibleForGroups"]}
              fields={["visibleForGroups"]}
              {...search}
            >
              <FormFieldRow fullWidth>
                <VisibleForGroupsField control={control} />
              </FormFieldRow>
            </SettingsSearchField>
            <FormFieldRow fullWidth>
              <AvailabilityStatus control={control} service={service} />
            </FormFieldRow>
          </FormFieldGrid>
        </FormPanel>
      </SearchablePanel>

      <SearchablePanel
        panelTitleKeywords={settingsSearchLabels("layers.permissions")}
        keywords={[
          ...settingsSearchLabels("layers.permission"),
          "behörighet",
          "permission",
          "roll",
          "role",
        ]}
        fields={["roleId"]}
        {...search}
      >
        <FormPanel title={t("layers.permissions")}>
          <FormFieldGrid>
            <SettingsSearchField
              labelKeys={["layers.permission"]}
              fields={["roleId"]}
              synonyms={["behörighet", "roll", "role"]}
              {...search}
            >
              <FormFieldRow>
                <Controller
                  name="roleId"
                  control={control}
                  render={({ field }) => (
                    <SelectWithHelp
                      labelKey="layers.permission"
                      helpKey="layers.help.permission"
                      {...field}
                      value={(field.value as string) ?? ""}
                    >
                      {(roles ?? []).map((role) => (
                        <MenuItem key={role.id} value={role.id}>
                          {role.title}
                        </MenuItem>
                      ))}
                    </SelectWithHelp>
                  )}
                />
              </FormFieldRow>
            </SettingsSearchField>
          </FormFieldGrid>
        </FormPanel>
      </SearchablePanel>

      {layerId && <UsedInMapsGrid layerId={layerId} />}
    </>
  );
}
