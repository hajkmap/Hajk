import { useEffect, useRef } from "react";
import Grid from "@mui/material/Grid";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  MenuItem,
  Typography,
} from "@mui/material";
import { Controller, useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import FormPanel from "../../../components/form-components/form-panel";
import FileUrlField from "./file-url-field";
import LegendPreview, { type LegendSource } from "./legend-preview";
import AttributeMultiSelect from "../feature-info/attribute-multi-select";
import {
  InlineLabelWithHelp,
  SelectWithHelp,
  TextFieldWithHelp,
} from "../../../components/form-components/field-label-with-help";

export interface LayerInfoClickModalValues {
  caption?: string;
  legendUrl?: string;
  legendIcon?: string;
  style?: string;
  /** The service has a style with labels for this sublayer. */
  hasLabelStyle?: boolean;
  /** That style's name; empty means the sublayer's name plus `_labels`. */
  labelStyle?: string;
  infoclickIcon?: string;
  searchDisplayName?: string;
  secondaryLabelFields?: string;
  searchShortDisplayName?: string;
  searchUrl?: string;
  searchPropertyName?: string;
  searchOutputFormat?: string;
  searchGeometryField?: string;
}

type FormValues = Required<LayerInfoClickModalValues>;

interface LayerInfoClickModalProps {
  open: boolean;
  layerName: string;
  onClose: () => void;
  onSave: (data: LayerInfoClickModalValues) => void;
  initialValues?: LayerInfoClickModalValues;
  availableStyles?: { name: string }[];
  /** WMS service URL, for previewing the legend the map client fetches. */
  serviceUrl?: string;
  /**
   * The layer has one sublayer. The map then ignores this sublayer's own
   * legend and shows the layer's legend from the display tab instead.
   */
  singleSublayer?: boolean;
  /** The layer's legend, which the map shows for a sublayer without its own. */
  layerLegendUrl?: string;
}

const toFormValues = (values?: LayerInfoClickModalValues): FormValues => ({
  caption: values?.caption ?? "",
  legendUrl: values?.legendUrl ?? "",
  legendIcon: values?.legendIcon ?? "",
  style: values?.style ?? "",
  hasLabelStyle: values?.hasLabelStyle === true,
  labelStyle: values?.labelStyle ?? "",
  infoclickIcon: values?.infoclickIcon ?? "",
  searchDisplayName: values?.searchDisplayName ?? "",
  secondaryLabelFields: values?.secondaryLabelFields ?? "",
  searchShortDisplayName: values?.searchShortDisplayName ?? "",
  searchUrl: values?.searchUrl ?? "",
  searchPropertyName: values?.searchPropertyName ?? "",
  searchOutputFormat: values?.searchOutputFormat ?? "",
  searchGeometryField: values?.searchGeometryField ?? "",
});

export default function LayerInfoClickModal({
  open,
  layerName,
  onClose,
  onSave,
  initialValues,
  availableStyles = [],
  serviceUrl = "",
  singleSublayer = false,
  layerLegendUrl = "",
}: LayerInfoClickModalProps) {
  const { t } = useTranslation();
  const {
    register,
    handleSubmit,
    control,
    reset,
    setValue,
    formState: { isDirty },
  } = useForm<FormValues>({ defaultValues: toFormValues(initialValues) });

  // The parent passes a new object on every render. Keep the latest copy in a
  // ref so the form resets when the dialog opens, and not on each keystroke.
  const initialValuesRef = useRef(initialValues);
  useEffect(() => {
    initialValuesRef.current = initialValues;
  }, [initialValues]);
  useEffect(() => {
    if (open) reset(toFormValues(initialValuesRef.current));
  }, [open, layerName, reset]);

  const hasLabelStyle = useWatch({ control, name: "hasLabelStyle" });
  const legendUrl = useWatch({ control, name: "legendUrl" }).trim();
  const legendIcon = useWatch({ control, name: "legendIcon" }).trim();
  const layerLegend = layerLegendUrl.trim();
  const inheritedLegend = singleSublayer ? "" : layerLegend;
  // The automatic legend from the service is previewed on the display tab.
  // Here the preview shows the sublayer's own image, or the layer's legend
  // when the map uses that instead.
  const previewSource: LegendSource = legendIcon
    ? "icon"
    : legendUrl
      ? "custom"
      : "layer";
  const previewSrc = legendIcon || legendUrl || inheritedLegend;

  const onSubmit = (data: FormValues) => {
    if (isDirty) {
      const { hasLabelStyle, ...rest } = data;
      onSave({
        ...Object.fromEntries(
          Object.entries(rest).map(([key, value]) => [key, value || undefined]),
        ),
        hasLabelStyle,
      });
    }
    onClose();
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>
        {t("layers.layerSettings", { name: layerName })}
      </DialogTitle>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSubmit(onSubmit)(e);
        }}
      >
        <DialogContent sx={{ maxHeight: "80vh" }}>
          <Alert severity="info" sx={{ mb: 2 }}>
            {t("layers.featureInfo.templateMovedToTab")}
          </Alert>

          <FormPanel title={t("common.general")}>
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, md: 6 }}>
                <TextFieldWithHelp
                  labelKey="layers.displayName"
                  helpKey="layers.help.displayName"
                  fullWidth
                  {...register("caption")}
                />
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <Controller
                  name="style"
                  control={control}
                  render={({ field }) => (
                    <SelectWithHelp
                      labelKey="layers.style"
                      helpKey="layers.help.style"
                      {...field}
                      displayEmpty
                      value={field.value ?? ""}
                      renderValue={(value) =>
                        value === "" ? "<default>" : String(value)
                      }
                    >
                      <MenuItem value="">{"<default>"}</MenuItem>
                      {availableStyles.map((s) => (
                        <MenuItem key={s.name} value={s.name}>
                          {s.name}
                        </MenuItem>
                      ))}
                    </SelectWithHelp>
                  )}
                />
              </Grid>
              <Grid size={12}>
                <Controller
                  name="hasLabelStyle"
                  control={control}
                  render={({ field }) => (
                    <FormControlLabel
                      control={
                        <Checkbox
                          checked={field.value}
                          onChange={(event) =>
                            field.onChange(event.target.checked)
                          }
                        />
                      }
                      label={
                        <InlineLabelWithHelp
                          label={t("layers.hasLabelStyle")}
                          help={t("layers.help.hasLabelStyle")}
                        />
                      }
                    />
                  )}
                />
              </Grid>
              {hasLabelStyle && (
                <Grid size={{ xs: 12, md: 6 }}>
                  <Controller
                    name="labelStyle"
                    control={control}
                    render={({ field }) => {
                      const fallback = `${layerName}_labels`;
                      const value = field.value ?? "";
                      // A saved style the service doesn't list stays selectable.
                      const styles = availableStyles.some(
                        (s) => s.name === value,
                      )
                        ? availableStyles
                        : value
                          ? [...availableStyles, { name: value }]
                          : availableStyles;
                      return (
                        <SelectWithHelp
                          labelKey="layers.labelStyle"
                          helpKey="layers.help.labelStyle"
                          {...field}
                          displayEmpty
                          value={value}
                          renderValue={(selected) =>
                            selected === "" ? fallback : String(selected)
                          }
                        >
                          <MenuItem value="">{fallback}</MenuItem>
                          {styles
                            .filter((s) => s.name !== fallback)
                            .map((s) => (
                              <MenuItem key={s.name} value={s.name}>
                                {s.name}
                              </MenuItem>
                            ))}
                        </SelectWithHelp>
                      );
                    }}
                  />
                </Grid>
              )}
            </Grid>
          </FormPanel>

          <FormPanel title={t("layers.legend")}>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              {t("layers.legendIntro")}
            </Typography>
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, md: 7 }}>
                  <Box
                    sx={{ display: "flex", flexDirection: "column", gap: 2 }}
                  >
                    <FileUrlField
                      labelKey="layers.legend"
                      helpKey="layers.help.sublayerLegend"
                      placeholder={inheritedLegend || undefined}
                      helperText={t(
                        singleSublayer
                          ? "layers.sublayerLegendUnusedHelper"
                          : inheritedLegend
                            ? "layers.sublayerLegendFromLayerHelper"
                            : "layers.sublayerLegendHelper",
                      )}
                      registration={register("legendUrl")}
                      onFile={(name) =>
                        setValue("legendUrl", name, { shouldDirty: true })
                      }
                    />
                    <FileUrlField
                      labelKey="layers.legendIcon"
                      helpKey="layers.help.sublayerLegendIcon"
                      helperText={t(
                        singleSublayer
                          ? "layers.sublayerLegendIconUnusedHelper"
                          : "layers.sublayerLegendIconHelper",
                      )}
                      registration={register("legendIcon")}
                      onFile={(name) =>
                        setValue("legendIcon", name, { shouldDirty: true })
                      }
                    />
                  </Box>
                </Grid>
                {previewSrc && (
                  <Grid size={{ xs: 12, md: 5 }}>
                    <LegendPreview
                      key={previewSrc}
                      src={previewSrc}
                      source={previewSource}
                    />
                  </Grid>
                )}
              </Grid>
          </FormPanel>

          <FormPanel title={t("common.infoclick")}>
            <TextFieldWithHelp
              labelKey="layers.infoClickIcon"
              helpKey="layers.help.infoClickIcon"
              fullWidth
              {...register("infoclickIcon")}
              helperText={t("layers.infoClickIconHelp")}
            />
          </FormPanel>

          <FormPanel title={t("layers.infoClickAndSearch")}>
            <Grid container spacing={2}>
              <Grid size={12}>
                <Controller
                  name="searchDisplayName"
                  control={control}
                  render={({ field }) => (
                    <AttributeMultiSelect
                      labelKey="layers.displayFieldInResultList"
                      helpKey="layers.help.primaryDisplayFields"
                      serviceUrl={serviceUrl}
                      typeNames={[layerName]}
                      value={field.value}
                      onChange={field.onChange}
                    />
                  )}
                />
              </Grid>
              <Grid size={12}>
                <Controller
                  name="secondaryLabelFields"
                  control={control}
                  render={({ field }) => (
                    <AttributeMultiSelect
                      labelKey="layers.secondaryDisplayFieldInResultList"
                      helpKey="layers.help.secondaryDisplayFields"
                      serviceUrl={serviceUrl}
                      typeNames={[layerName]}
                      value={field.value}
                      onChange={field.onChange}
                    />
                  )}
                />
              </Grid>
              <Grid size={12}>
                <Controller
                  name="searchShortDisplayName"
                  control={control}
                  render={({ field }) => (
                    <AttributeMultiSelect
                      labelKey="layers.shortDisplayField"
                      helpKey="layers.help.shortDisplayFields"
                      serviceUrl={serviceUrl}
                      typeNames={[layerName]}
                      value={field.value}
                      onChange={field.onChange}
                    />
                  )}
                />
              </Grid>
            </Grid>
          </FormPanel>

          <FormPanel title={t("layers.search")}>
            <Grid container spacing={2}>
              <Grid size={12}>
                <TextFieldWithHelp
                  labelKey="layers.searchSettings.url"
                  helpKey="layers.help.searchUrl"
                  fullWidth
                  {...register("searchUrl")}
                />
              </Grid>
              <Grid size={12}>
                <Controller
                  name="searchPropertyName"
                  control={control}
                  render={({ field }) => (
                    <AttributeMultiSelect
                      labelKey="layers.searchFields"
                      helpKey="layers.help.searchFields"
                      serviceUrl={serviceUrl}
                      typeNames={[layerName]}
                      value={field.value}
                      onChange={field.onChange}
                    />
                  )}
                />
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <TextFieldWithHelp
                  labelKey="layers.searchSettings.outputFormat"
                  helpKey="layers.help.searchOutputFormat"
                  fullWidth
                  {...register("searchOutputFormat")}
                />
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <TextFieldWithHelp
                  labelKey="layers.searchSettings.geometryField"
                  helpKey="layers.help.geometryField"
                  fullWidth
                  {...register("searchGeometryField")}
                />
              </Grid>
            </Grid>
          </FormPanel>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>{t("common.cancel")}</Button>
          <Button type="submit" variant="contained">
            {t("common.dialog.okBtn")}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
