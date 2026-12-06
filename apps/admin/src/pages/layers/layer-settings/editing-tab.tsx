import { useMemo } from "react";
import {
  useWatch,
  type Control,
  type FieldValues,
  type UseFormSetValue,
} from "react-hook-form";
import type { Layer } from "../../../api/layers";
import type { Service } from "../../../api/services";
import { SettingsSearchField } from "../../../components/form-components/searchable-field";
import SearchablePanel from "../../../components/form-components/searchable-panel";
import { useSettingsSearchLabels } from "../../../hooks/use-settings-search-labels";
import EditingLayerSettings from "../components/editing-layer-settings";
import {
  editingOptionsFrom,
  type EditableFieldConfig,
} from "../types/editing-layer";
import type { SettingsSearchProps } from "./settings-search-props";

const LABEL_KEYS = [
  "layers.editing.tab",
  "layers.editing.wfstSection",
  "layers.editing.uri",
  "layers.editing.geometrySection",
  "layers.editing.geometryTypes",
  "layers.searchSettings.geometryField",
  "layers.editing.editableFields",
  "layers.editing.geometry.point",
  "layers.editing.geometry.line",
  "layers.editing.geometry.polygon",
  "layers.editing.allowMultiGeometries",
  "layers.editing.forceZ",
];

const FIELDS = [
  "searchSettings.geometryField",
  "options.uri",
  "options.idField",
  "options.editPoint",
  "options.editLine",
  "options.editPolygon",
  "options.allowMultiGeometries",
  "options.forceZ",
];

const SYNONYMS = [
  "redigering",
  "editing",
  "geometri",
  "geometry",
  "fält",
  "fields",
  "punkt",
  "linje",
  "polygon",
];

const NO_FIELDS: EditableFieldConfig[] = [];

const fieldsOf = (value: unknown) =>
  Array.isArray(value) ? (value as EditableFieldConfig[]) : NO_FIELDS;

interface EditingTabProps {
  control: Control<FieldValues>;
  setValue: UseFormSetValue<FieldValues>;
  search: SettingsSearchProps;
  showSettings: boolean;
  layer: Layer;
  service: Service | undefined;
}

export default function EditingTab({
  control,
  setValue,
  search,
  showSettings,
  layer,
  service,
}: EditingTabProps) {
  const settingsSearchLabels = useSettingsSearchLabels();
  const [
    geometryField,
    uri,
    idField,
    forceZ,
    editPoint,
    editLine,
    editPolygon,
    allowMultiGeometries,
    editableFieldsValue,
    nonEditableFieldsValue,
  ] = useWatch({
    control,
    name: [
      "searchSettings.geometryField",
      "options.uri",
      "options.idField",
      "options.forceZ",
      "options.editPoint",
      "options.editLine",
      "options.editPolygon",
      "options.allowMultiGeometries",
      "options.editableFields",
      "options.nonEditableFields",
    ],
  }) as [string | undefined, ...unknown[]];
  const options = useMemo(
    () =>
      editingOptionsFrom({
        uri,
        idField,
        forceZ,
        editPoint,
        editLine,
        editPolygon,
        allowMultiGeometries,
      }),
    [uri, idField, forceZ, editPoint, editLine, editPolygon, allowMultiGeometries],
  );
  const editableFields = fieldsOf(editableFieldsValue);
  const nonEditableFields = fieldsOf(nonEditableFieldsValue);
  const savedFields = {
    editableFields: fieldsOf(layer.options?.editableFields),
    nonEditableFields: fieldsOf(layer.options?.nonEditableFields),
  };

  return (
    <SearchablePanel
      panelTitleKeywords={settingsSearchLabels("layers.editing.tab")}
      keywords={[...settingsSearchLabels(...LABEL_KEYS), ...SYNONYMS]}
      fields={FIELDS}
      {...search}
    >
      {showSettings && service && (
        <SettingsSearchField
          labelKeys={LABEL_KEYS}
          fields={FIELDS}
          synonyms={SYNONYMS}
          {...search}
        >
          <EditingLayerSettings
            serviceUrl={service.url}
            typeName={layer.selectedLayers?.[0] ?? ""}
            geometryField={geometryField ?? ""}
            onGeometryFieldChange={(value) =>
              setValue("searchSettings.geometryField", value, {
                shouldDirty: true,
              })
            }
            options={options}
            onOptionsChange={(changed) => {
              Object.entries(changed).forEach(([key, value]) => {
                setValue(`options.${key}`, value, {
                  shouldDirty: true,
                });
              });
            }}
            editableFields={editableFields}
            nonEditableFields={nonEditableFields}
            savedFields={savedFields}
            onFieldsChange={(editable, nonEditable) => {
              setValue("options.editableFields", editable, {
                shouldDirty: true,
              });
              setValue("options.nonEditableFields", nonEditable, {
                shouldDirty: true,
              });
            }}
          />
        </SettingsSearchField>
      )}
    </SearchablePanel>
  );
}
