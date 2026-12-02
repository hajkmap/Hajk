import { TextField, FormControlLabel, MenuItem, Checkbox } from "@mui/material";

import FormPanel from "../../../components/form-components/form-panel";
import FormFieldGrid, {
  FormFieldRow,
} from "../../../components/form-components/form-field-grid";
import FormAccordion from "../../../components/form-components/form-accordion";

import {
  Control,
  Controller,
  FieldValues,
  useForm,
  useWatch,
} from "react-hook-form";
import { SketchPicker } from "react-color";
import { useTranslation } from "react-i18next";
import { Tool } from "../../../api/tools";
import { SelectWithHelp } from "../../../components/form-components/field-label-with-help";
import { FieldLabelWithHelp } from "../../../components/form-components/field-help-tooltip";
import ToolNameField from "./tool-name-field";
import { printDefaults } from "./tool-option-defaults";
import {
  CheckboxOption,
  GroupsOption,
  NumberOption,
  TextOption,
} from "./tool-option-fields";

interface PrintToolRendererProps {
  tool: Tool;
  control?: Control<FieldValues>;
}

export default function PrintToolRenderer({
  tool,
  control: parentControl,
}: PrintToolRendererProps) {
  const { t } = useTranslation();

  const { control: localControl } = useForm<FieldValues>({
    defaultValues: {
      type: tool?.type ?? "print",
      options: { ...printDefaults, ...tool?.options },
    },
  });

  // Use the parent form's control when provided (keeps these fields in the
  // page's single save flow); otherwise fall back to a local, standalone form.
  const control = parentControl ?? localControl;
  const useMargin = useWatch({ control, name: "options.useMargin" }) as boolean;

  return (
    <>
      {/* ─────────────────────────────────────────────
         BASIC INFORMATION
      ───────────────────────────────────────────── */}
      <FormPanel title={t("common.information")}>
        <FormFieldGrid>
          <ToolNameField control={control} />
          <FormFieldRow>
            <Controller
              name="options.instruction"
              control={control}
              defaultValue={tool?.options?.instruction ?? ""}
              render={({ field }) => (
                <TextField
                  label={t("tools.instruction")}
                  fullWidth
                  multiline
                  rows={4}
                  value={
                    typeof field.value === "string" && field.value
                      ? atob(field.value)
                      : ""
                  }
                  onChange={(e) => field.onChange(btoa(e.target.value))}
                />
              )}
            />
          </FormFieldRow>

          <FormFieldRow>
            <Controller
              name="options.visibleAtStart"
              control={control}
              defaultValue={Boolean(tool?.options?.visibleAtStart)}
              render={({ field }) => (
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={!!field.value}
                      onChange={(_, checked) => field.onChange(checked)}
                    />
                  }
                  label={t("tools.visibleAtStart")}
                />
              )}
            />
          </FormFieldRow>
          <GroupsOption control={control} />
        </FormFieldGrid>
      </FormPanel>

      {/* ─────────────────────────────────────────────
         IMAGE PROCESSING SETTINGS
      ───────────────────────────────────────────── */}
      <FormAccordion title={t("tools.imageProcessing")}>
        <FormFieldGrid>
          <CheckboxOption
            control={control}
            name="options.useCustomTileLoaders"
            labelKey="tools.useCustomTileLoaders"
            helpKey="tools.useCustomTileLoadersHelp"
          />
          <NumberOption
            control={control}
            name="options.maxTileSize"
            labelKey="tools.maxTileSize"
            helpKey="tools.maxTileSizeHelp"
          />
        </FormFieldGrid>
      </FormAccordion>

      {/* ─────────────────────────────────────────────
         PRINT METADATA
      ───────────────────────────────────────────── */}
      <FormAccordion title={t("tools.printMetadata")}>
        <FormFieldGrid sx={{ alignItems: "end" }}>
          {(
            [
              ["copyright", "tools.copyright"],
              ["disclaimer", "tools.disclaimer"],
              ["date", "tools.date"],
              ["scales", "tools.scales"],
              ["scaleMeters", "tools.scaleMeters"],
              ["dpis", "tools.dpis"],
            ] as const
          ).map(([key, labelKey]) => (
            <TextOption
              key={key}
              control={control}
              name={`options.${key}`}
              labelKey={labelKey}
            />
          ))}
          <TextOption
            control={control}
            name="options.paperFormats"
            labelKey="tools.paperFormats"
            fullWidth
          />
          <TextOption
            control={control}
            name="options.logo"
            labelKey="tools.logo"
            helpKey="tools.logoHelp"
          />
          <TextOption
            control={control}
            name="options.northArrow"
            labelKey="tools.northArrow"
            helpKey="tools.northArrowHelp"
          />
          <NumberOption
            control={control}
            name="options.logoMaxWidth"
            labelKey="tools.logoMaxWidth"
            helpKey="tools.logoMaxWidthHelp"
          />
          <NumberOption
            control={control}
            name="options.northArrowMaxWidth"
            labelKey="tools.northArrowMaxWidth"
            helpKey="tools.northArrowMaxWidthHelp"
          />
        </FormFieldGrid>
      </FormAccordion>

      {/* ─────────────────────────────────────────────
         PRINT TOGGLES
      ───────────────────────────────────────────── */}
      <FormAccordion title={t("tools.printToggles")}>
        <FormFieldGrid>
          {(
            [
              ["includeLogo", "tools.includeLogo"],
              ["includeNorthArrow", "tools.includeNorthArrow"],
              ["includeScaleBar", "tools.includeScaleBar"],
              ["includeQrCode", "tools.includeQrCode"],
              ["includeImageBorder", "tools.includeImageBorder"],
              ["allowLegendsInPdfOutput", "tools.allowLegendsInPdfOutput"],
              ["generateLegendsByDefault", "tools.generateLegendsByDefault"],
              ["useMargin", "tools.useMargin"],
            ] as const
          ).map(([key, labelKey]) => (
            <CheckboxOption
              key={key}
              control={control}
              name={`options.${key}`}
              labelKey={labelKey}
              helpKey={
                key === "allowLegendsInPdfOutput" ||
                key === "generateLegendsByDefault" ||
                key === "useMargin"
                  ? `${labelKey}Help`
                  : undefined
              }
            />
          ))}
          <FormFieldRow>
            <Controller
              name="options.useTextIconsInMargin"
              control={control}
              render={({ field }) => (
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={!!field.value}
                      disabled={!useMargin}
                      onChange={(_, checked) => field.onChange(checked)}
                    />
                  }
                  label={
                    <FieldLabelWithHelp
                      label={t("tools.useTextIconsInMargin")}
                      help={t("tools.useTextIconsInMarginHelp")}
                    />
                  }
                />
              )}
            />
          </FormFieldRow>
        </FormFieldGrid>
        <FormFieldGrid sx={{ alignItems: "end", mt: 1.5 }}>
          {(
            [
              ["logoPlacement", "tools.logoPlacement"],
              ["northArrowPlacement", "tools.northArrowPlacement"],
              ["scaleBarPlacement", "tools.scaleBarPlacement"],
              ["qrCodePlacement", "tools.qrCodePlacement"],
            ] as const
          ).map(([key, labelKey]) => (
            <FormFieldRow key={key}>
              <Controller
                name={`options.${key}`}
                control={control}
                defaultValue={tool?.options?.[key] ?? "topRight"}
                render={({ field }) => (
                  <SelectWithHelp
                    labelKey={labelKey}
                    value={typeof field.value === "string" ? field.value : "topRight"}
                    onChange={(event) => field.onChange(event.target.value)}
                    onBlur={field.onBlur}
                  >
                    <MenuItem value="topLeft">{t("tools.topLeft")}</MenuItem>
                    <MenuItem value="topRight">{t("tools.topRight")}</MenuItem>
                    <MenuItem value="bottomLeft">
                      {t("tools.bottomLeft")}
                    </MenuItem>
                    <MenuItem value="bottomRight">
                      {t("tools.bottomRight")}
                    </MenuItem>
                  </SelectWithHelp>
                )}
              />
            </FormFieldRow>
          ))}
          <FormFieldRow>
            <Controller
              name="options.textFontSize"
              control={control}
              render={({ field }) => (
                <SelectWithHelp
                  labelKey="tools.textFontSize"
                  helpKey="tools.textFontSizeHelp"
                  value={Number(field.value) || 8}
                  onChange={(event) =>
                    field.onChange(Number(event.target.value))
                  }
                  onBlur={field.onBlur}
                >
                  <MenuItem value={8}>{t("tools.fontSizeSmall")}</MenuItem>
                  <MenuItem value={11}>{t("tools.fontSizeMedium")}</MenuItem>
                  <MenuItem value={13}>{t("tools.fontSizeLarge")}</MenuItem>
                </SelectWithHelp>
              )}
            />
          </FormFieldRow>
          <FormFieldRow>
            <Controller
              name="options.textFontWeight"
              control={control}
              render={({ field }) => (
                <SelectWithHelp
                  labelKey="tools.textFontWeight"
                  helpKey="tools.textFontWeightHelp"
                  value={field.value === "bold" ? "bold" : "normal"}
                  onChange={(event) => field.onChange(event.target.value)}
                  onBlur={field.onBlur}
                >
                  <MenuItem value="normal">
                    {t("tools.fontWeightNormal")}
                  </MenuItem>
                  <MenuItem value="bold">{t("tools.fontWeightBold")}</MenuItem>
                </SelectWithHelp>
              )}
            />
          </FormFieldRow>
        </FormFieldGrid>
      </FormAccordion>

      {/* ─────────────────────────────────────────────
         PRINT COLORS
      ───────────────────────────────────────────── */}
      <FormAccordion title={t("tools.printColors")} defaultExpanded>
        <FormFieldGrid>
          <FormFieldRow>
            <FieldLabelWithHelp
              label={t("tools.mapTextColor")}
              help={t("tools.mapTextColorHelp")}
            />
            <Controller
              name="options.mapTextColor"
              control={control}
              defaultValue={tool?.options?.mapTextColor ?? "#000000"}
              render={({ field }) => (
                <SketchPicker
                  color={
                    typeof field.value === "string" ? field.value : "#000000"
                  }
                  onChangeComplete={(color) => field.onChange(color.hex)}
                />
              )}
            />
          </FormFieldRow>
        </FormFieldGrid>
      </FormAccordion>
    </>
  );
}
