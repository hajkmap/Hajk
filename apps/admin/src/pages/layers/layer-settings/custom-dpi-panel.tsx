import { useState } from "react";
import {
  Box,
  Button,
  Checkbox,
  FormControlLabel,
  FormGroup,
  IconButton,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import { Controller, type Control, type FieldValues } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { TextFieldWithHelp } from "../../../components/form-components/field-label-with-help";
import FormFieldGrid, {
  FormFieldRow,
} from "../../../components/form-components/form-field-grid";
import FormPanel from "../../../components/form-components/form-panel";
import { SettingsSearchField } from "../../../components/form-components/searchable-field";
import SearchablePanel from "../../../components/form-components/searchable-panel";
import { useSettingsSearchLabels } from "../../../hooks/use-settings-search-labels";
import { useLayerFieldLabels } from "../use-layer-field-labels";
import type { SettingsSearchProps } from "./settings-search-props";

interface DpiRow {
  pxRatio: number;
  dpi: number;
}

interface CustomDpiPanelProps {
  control: Control<FieldValues>;
  search: SettingsSearchProps;
}

export default function CustomDpiPanel({ control, search }: CustomDpiPanelProps) {
  const { t } = useTranslation();
  const settingsSearchLabels = useSettingsSearchLabels();
  const { fieldLabel } = useLayerFieldLabels();
  const [useCustomDpiList, setUseCustomDpiList] = useState<boolean>(false);
  const [customDpiList, setCustomDpiList] = useState<DpiRow[]>([
    { pxRatio: 0, dpi: 90 },
    { pxRatio: 2, dpi: 180 },
  ]);

  const handleUpdateDpiList = (
    index: number,
    key: keyof DpiRow,
    value: string,
  ) => {
    if (value.includes(".") || value.includes(",")) {
      return;
    }
    const numValue = parseInt(value, 10) || 0;
    const newList = [...customDpiList];
    newList[index] = { ...newList[index], [key]: numValue };
    setCustomDpiList(newList);
  };

  const handleRemoveDpiListRow = (index: number) => {
    if (customDpiList.length <= 1) {
      return;
    }
    const newList = [...customDpiList];
    newList.splice(index, 1);
    setCustomDpiList(newList);
  };

  const handleAddDpiListRow = () => {
    setCustomDpiList([...customDpiList, { pxRatio: 0, dpi: 90 }]);
  };

  return (
    <SearchablePanel
      panelTitleKeywords={settingsSearchLabels("layers.customDpi")}
      keywords={[
        ...settingsSearchLabels(
          "layers.customDpi",
          "layers.useCustomDpiList",
          "layers.pxRatio",
          "layers.dpi",
          "layers.addDpiRow",
        ),
        "dpi",
      ]}
      fields={["useCustomDpiList"]}
      {...search}
    >
      <FormPanel title={t("layers.customDpi")}>
        <FormFieldGrid>
          <SettingsSearchField
            labelKeys={["layers.useCustomDpiList"]}
            fields={["useCustomDpiList"]}
            synonyms={["dpi list", "dpi-lista"]}
            {...search}
          >
            <FormFieldRow>
              <FormGroup>
                <FormControlLabel
                  control={
                    <Controller
                      name="useCustomDpiList"
                      control={control}
                      render={({ field }) => (
                        <Checkbox
                          {...field}
                          checked={Boolean(field.value as boolean)}
                          onChange={(e) => {
                            field.onChange(e.target.checked);
                            setUseCustomDpiList(e.target.checked);
                          }}
                        />
                      )}
                    />
                  }
                  label={fieldLabel(
                    "layers.useCustomDpiList",
                    "layers.help.useCustomDpiList",
                  )}
                />
              </FormGroup>
            </FormFieldRow>
          </SettingsSearchField>
          {useCustomDpiList && (
            <SettingsSearchField
              labelKeys={["layers.pxRatio", "layers.dpi", "layers.addDpiRow"]}
              synonyms={["dpi", "px ratio", "pixel ratio", "pixelratio"]}
              {...search}
            >
              <FormFieldGrid>
                {customDpiList.map((item, index) => (
                  <FormFieldRow key={index} fullWidth>
                    <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
                      <TextFieldWithHelp
                        labelKey="layers.pxRatio"
                        helpKey="layers.help.pxRatio"
                        type="number"
                        value={item.pxRatio}
                        onChange={(e) =>
                          handleUpdateDpiList(index, "pxRatio", e.target.value)
                        }
                        sx={{ width: 150 }}
                      />
                      <TextFieldWithHelp
                        labelKey="layers.dpi"
                        helpKey="layers.help.dpi"
                        type="number"
                        value={item.dpi}
                        onChange={(e) =>
                          handleUpdateDpiList(index, "dpi", e.target.value)
                        }
                        sx={{ width: 150 }}
                      />
                      <IconButton
                        onClick={() => handleRemoveDpiListRow(index)}
                        disabled={customDpiList.length <= 1}
                        color="error"
                        aria-label={t("common.delete")}
                      >
                        <DeleteIcon />
                      </IconButton>
                    </Box>
                  </FormFieldRow>
                ))}
                <FormFieldRow>
                  <Button
                    variant="outlined"
                    startIcon={<AddIcon />}
                    onClick={handleAddDpiListRow}
                  >
                    {t("layers.addDpiRow")}
                  </Button>
                </FormFieldRow>
              </FormFieldGrid>
            </SettingsSearchField>
          )}
        </FormFieldGrid>
      </FormPanel>
    </SearchablePanel>
  );
}
