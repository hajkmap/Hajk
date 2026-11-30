import { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  IconButton,
  MenuItem,
  Typography,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import {
  Controller,
  useFieldArray,
  useWatch,
  type Control,
  type FieldValues,
  type UseFormGetValues,
  type UseFormRegister,
  type UseFormSetValue,
} from "react-hook-form";
import { useTranslation } from "react-i18next";
import FormAccordion from "../../../components/form-components/form-accordion";
import FormFieldGrid, {
  FormFieldRow,
} from "../../../components/form-components/form-field-grid";
import FormPanel from "../../../components/form-components/form-panel";
import {
  SelectWithHelp,
  TextFieldWithHelp,
} from "../../../components/form-components/field-label-with-help";
import { SettingsSearchField } from "../../../components/form-components/searchable-field";
import SearchablePanel from "../../../components/form-components/searchable-panel";
import { serviceRequestUrl } from "../../../lib/service-request-url";
import { useUndoableState } from "../../../components/undo/use-undoable-state";
import type { UndoControls } from "../../../components/undo/use-undo-stack";
import {
  attributionFromCapabilities,
  defaultRequestEncoding,
  detectHighDpiCandidates,
  emptyHighDpiRow,
  highDpiRowForCandidate,
  highDpiTileFactor,
  layerById,
  matrixGeometry,
  parseWmtsCapabilities,
  selectionForLayer,
  urlForEncoding,
  urlWarningCode,
  type WmtsCapabilities,
  type WmtsFormValues,
  type WmtsHighDpiFormRow,
  type WmtsStyleOption,
} from "./wmts-fields";

interface WmtsLayerSettingsProps {
  control: Control<FieldValues>;
  register: UseFormRegister<FieldValues>;
  setValue: UseFormSetValue<FieldValues>;
  getValues: UseFormGetValues<FieldValues>;
  serviceUrl: string;
  searchTerm: string;
  allValues: FieldValues | undefined;
  /** The page's undo stack. */
  undo: UndoControls;
}

function capabilitiesRequestUrl(url: string): string {
  if (/GetCapabilities/i.test(url)) return url;
  return serviceRequestUrl(url, {
    SERVICE: "WMTS",
    REQUEST: "GetCapabilities",
    VERSION: "1.0.0",
  });
}

function withCurrent(options: string[], current: string): string[] {
  if (!current || options.includes(current)) return options;
  return [current, ...options];
}

export default function WmtsLayerSettings({
  control,
  register,
  setValue,
  getValues,
  serviceUrl,
  searchTerm,
  allValues,
  undo,
}: WmtsLayerSettingsProps) {
  const { t } = useTranslation();
  const search = { searchTerm, allValues };
  const [capabilities, setCapabilities] = useState<WmtsCapabilities | null>(null);
  // Which of the layer's resources is chosen, undone with the fields it fills.
  const [selectedResource, chooseResourceIndex, setSelectedResource] =
    useUndoableState(undo, "wmtsResource", "");
  const [loading, setLoading] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const didFetch = useRef(false);

  const { fields, append, remove, update, replace } = useFieldArray({
    control,
    name: "options.wmts.highDpiVariants",
  });

  const wmts = useWatch({ control, name: "options.wmts" }) as
    | WmtsFormValues
    | undefined;
  const layerId = wmts?.layer ?? "";
  const activeLayer = layerById(capabilities, layerId);
  const matrixNames = withCurrent(activeLayer?.matrixSets ?? [], wmts?.matrixSet ?? "");
  const candidates = detectHighDpiCandidates(
    wmts?.matrixSet ?? "",
    activeLayer?.matrixSets ?? [],
    (wmts?.highDpiVariants ?? []).map((row) => row.matrixSet),
  );
  const warning = urlWarningCode(wmts?.url ?? "", wmts?.requestEncoding ?? "REST");

  const setWmts = useCallback(
    (name: string, value: unknown) => {
      setValue(`options.wmts.${name}`, value, {
        shouldDirty: true,
        shouldValidate: true,
      });
    },
    [setValue],
  );

  const currentForm = useCallback((): WmtsFormValues => {
    return (getValues("options.wmts") as WmtsFormValues | undefined) ?? {
      layer: "",
      url: "",
      matrixSet: "",
      style: "",
      requestEncoding: "REST",
      imageFormat: "",
      dimensions: "",
      projection: "",
      origins: "",
      resolutions: "",
      matrixIds: "",
      sizes: "",
      tileSize: "",
      crossOrigin: "",
      rotateMap: "n",
      highDpiVariants: [],
    };
  }, [getValues]);

  const load = useCallback(
    async (url: string) => {
      setLoading(true);
      setLoadFailed(false);
      try {
        const response = await fetch(capabilitiesRequestUrl(url));
        if (!response.ok) throw new Error(String(response.status));
        const parsed = parseWmtsCapabilities(await response.text(), url);
        setCapabilities(parsed);
        const form = currentForm();
        const layer = layerById(parsed, form.layer);
        const index =
          layer?.resources.findIndex(
            (resource) =>
              resource.format === form.imageFormat && resource.template === form.url,
          ) ?? -1;
        setSelectedResource(index >= 0 ? String(index) : "");
      } catch {
        setLoadFailed(true);
      } finally {
        setLoading(false);
      }
    },
    [currentForm],
  );

  useEffect(() => {
    if (didFetch.current || !serviceUrl) return;
    didFetch.current = true;
    void load(serviceUrl);
  }, [load, serviceUrl]);

  const fillIfEmpty = (name: string, value: string) => {
    if (!value || String(getValues(name) ?? "").trim()) return;
    setValue(name, value, { shouldDirty: true });
  };

  const setWmtsStyle = (style: string) => {
    setWmts("style", style);
    setValue("style", style, { shouldDirty: true });
  };

  const chooseLayer = (nextLayerId: string) => {
    if (!capabilities) {
      setWmts("layer", nextLayerId);
      return;
    }
    const selection = selectionForLayer(capabilities, nextLayerId);
    const { highDpiVariants, ...fields } = selection.patch;
    // The rows first: the fields written after them carry them, so the whole
    // choice is one step to undo.
    if (highDpiVariants !== undefined) replace(highDpiVariants);
    for (const [key, value] of Object.entries(fields)) setWmts(key, value);
    const layer = layerById(capabilities, nextLayerId);
    chooseResourceIndex(layer?.resources[0] ? "0" : "");
    fillIfEmpty("name", selection.title);
    fillIfEmpty("metadata.description", selection.abstract);
    fillIfEmpty("legendUrl", selection.legendUrl);
    fillIfEmpty("metadata.attribution", attributionFromCapabilities(capabilities));
    if (selection.patch.style !== undefined) setWmtsStyle(selection.patch.style);
  };

  const chooseMatrixSet = (matrixSet: string) => {
    setWmts("matrixSet", matrixSet);
    const geometry = matrixGeometry(capabilities, layerId, matrixSet);
    if (!geometry) return;
    setWmts("origins", geometry.origins);
    setWmts("resolutions", geometry.resolutions);
    setWmts("matrixIds", geometry.matrixIds);
    setWmts("sizes", geometry.sizes);
    setWmts("tileSize", geometry.tileSize);
  };

  const chooseResource = (index: string) => {
    chooseResourceIndex(index);
    const resources = activeLayer?.resources ?? [];
    const resource = resources[Number(index)];
    if (!resource) return;
    const form = currentForm();
    let encoding = form.requestEncoding;
    if (encoding === "REST" && !resource.template) {
      encoding = defaultRequestEncoding(
        resources,
        capabilities?.allowedGetTileEncodings ?? [],
      );
      setWmts("requestEncoding", encoding);
    }
    setWmts("imageFormat", resource.format);
    if (encoding === "REST" && resource.template) {
      setWmts("url", resource.template);
      return;
    }
    if (encoding === "KVP_TEMPLATE") {
      setWmts(
        "url",
        urlForEncoding({
          requestEncoding: encoding,
          url: form.url,
          imageFormat: resource.format,
          dimensions: form.dimensions,
          getTileBaseUrl: capabilities?.getTileBaseUrl ?? "",
          resources,
          selectedResource: index,
        }),
      );
    }
  };

  const chooseEncoding = (requestEncoding: string) => {
    const form = currentForm();
    setWmts("requestEncoding", requestEncoding);
    setWmts(
      "url",
      urlForEncoding({
        requestEncoding,
        url: form.url,
        imageFormat: form.imageFormat,
        dimensions: form.dimensions,
        getTileBaseUrl: capabilities?.getTileBaseUrl ?? "",
        resources: activeLayer?.resources ?? [],
        selectedResource,
      }),
    );
  };

  const rebuildTemplateUrl = (patch: { imageFormat?: string; dimensions?: string }) => {
    const form = currentForm();
    if (form.requestEncoding !== "KVP_TEMPLATE") return;
    setWmts(
      "url",
      urlForEncoding({
        requestEncoding: "KVP_TEMPLATE",
        url: form.url,
        imageFormat: patch.imageFormat ?? form.imageFormat,
        dimensions: patch.dimensions ?? form.dimensions,
        getTileBaseUrl: capabilities?.getTileBaseUrl ?? "",
        resources: layerById(capabilities, form.layer)?.resources ?? [],
        selectedResource,
      }),
    );
  };

  const styles: WmtsStyleOption[] = (() => {
    const available = activeLayer?.styles ?? [];
    if (!wmts?.style || available.some((style) => style.id === wmts.style)) {
      return available;
    }
    return [{ id: wmts.style, isDefault: false, legendUrl: "" }, ...available];
  })();

  const styleLabel = (style: WmtsStyleOption) =>
    `${style.id === "" ? t("layers.wmts.styleEmpty") : style.id}${
      style.isDefault ? ` (${t("layers.wmts.styleIsDefault")})` : ""
    }`;

  return (
    <SearchablePanel
      panelTitleKeywords={[t("layers.wmts.settings")]}
      keywords={["wmts", "matrix", "matris", "dpi", "tile", "ruta"]}
      fields={[
        "options.wmts.layer",
        "options.wmts.matrixSet",
        "options.wmts.imageFormat",
        "options.wmts.dimensions",
        "options.wmts.requestEncoding",
        "options.wmts.url",
        "options.wmts.origins",
        "options.wmts.resolutions",
        "options.wmts.matrixIds",
        "options.wmts.sizes",
        "options.wmts.tileSize",
        "options.wmts.style",
        "options.wmts.crossOrigin",
        "options.wmts.rotateMap",
        "options.wmts.highDpiVariants",
      ]}
      searchTerm={searchTerm}
      allValues={allValues}
    >
      <FormPanel title={t("layers.wmts.settings")}>
        <FormFieldGrid>
          {loadFailed ? (
            <FormFieldRow fullWidth>
              <Alert
                severity="warning"
                action={
                  <Button
                    type="button"
                    color="inherit"
                    size="small"
                    disabled={loading || !serviceUrl}
                    onClick={() => {
                      if (serviceUrl) void load(serviceUrl);
                    }}
                  >
                    {t("common.retry")}
                  </Button>
                }
              >
                {t("layers.wmts.fetchFailed")}
              </Alert>
            </FormFieldRow>
          ) : null}

          <SettingsSearchField
            labelKeys={["layers.wmts.layer"]}
            fields={["options.wmts.layer"]}
            {...search}
          >
            <FormFieldRow>
              {capabilities ? (
                <Controller
                  name="options.wmts.layer"
                  control={control}
                  render={({ field }) => (
                    <SelectWithHelp
                      labelKey="layers.wmts.layer"
                      helpKey="layers.wmts.layerHelp"
                      {...field}
                      value={(field.value as string) ?? ""}
                      onChange={(event) => chooseLayer(String(event.target.value))}
                      displayEmpty
                    >
                      <MenuItem value="">{t("layers.wmts.chooseLayer")}</MenuItem>
                      {withCurrent(
                        capabilities.layers.map((layer) => layer.id),
                        String(field.value ?? ""),
                      ).map((id) => {
                        const layer = capabilities.layers.find((item) => item.id === id);
                        return (
                          <MenuItem key={id || "(empty)"} value={id}>
                            {layer?.title ?? id}
                          </MenuItem>
                        );
                      })}
                    </SelectWithHelp>
                  )}
                />
              ) : (
                <TextFieldWithHelp
                  labelKey="layers.wmts.layer"
                  helpKey="layers.wmts.layerHelp"
                  fullWidth
                  {...register("options.wmts.layer")}
                />
              )}
            </FormFieldRow>
          </SettingsSearchField>

          <SettingsSearchField
            labelKeys={["layers.wmts.matrixSet"]}
            fields={["options.wmts.matrixSet"]}
            {...search}
          >
            <FormFieldRow>
              {capabilities && matrixNames.length > 0 ? (
                <Controller
                  name="options.wmts.matrixSet"
                  control={control}
                  render={({ field }) => (
                    <SelectWithHelp
                      labelKey="layers.wmts.matrixSet"
                      helpKey="layers.wmts.matrixSetHelp"
                      {...field}
                      value={(field.value as string) ?? ""}
                      onChange={(event) => chooseMatrixSet(String(event.target.value))}
                      displayEmpty
                    >
                      <MenuItem value="">{t("layers.wmts.chooseMatrixSet")}</MenuItem>
                      {matrixNames.map((name) => (
                        <MenuItem key={name} value={name}>
                          {name}
                        </MenuItem>
                      ))}
                    </SelectWithHelp>
                  )}
                />
              ) : (
                <TextFieldWithHelp
                  labelKey="layers.wmts.matrixSet"
                  helpKey="layers.wmts.matrixSetHelp"
                  fullWidth
                  {...register("options.wmts.matrixSet")}
                />
              )}
            </FormFieldRow>
          </SettingsSearchField>

          {activeLayer && activeLayer.resources.length > 0 ? (
            <SettingsSearchField
              labelKeys={["layers.wmts.resource"]}
              {...search}
            >
              <FormFieldRow fullWidth>
                <SelectWithHelp
                  labelKey="layers.wmts.resource"
                  helpKey="layers.wmts.resourceHelp"
                  value={selectedResource}
                  onChange={(event) => chooseResource(String(event.target.value))}
                  displayEmpty
                >
                  <MenuItem value="">{t("layers.wmts.chooseResource")}</MenuItem>
                  {activeLayer.resources.map((resource, index) => (
                    <MenuItem key={`${resource.format}-${index}`} value={String(index)}>
                      {`${resource.format}${resource.template ? ` @ ${resource.template}` : ""}`}
                    </MenuItem>
                  ))}
                </SelectWithHelp>
              </FormFieldRow>
            </SettingsSearchField>
          ) : null}

          <SettingsSearchField
            labelKeys={["layers.wmts.imageFormat"]}
            fields={["options.wmts.imageFormat"]}
            {...search}
          >
            <FormFieldRow>
              <Controller
                name="options.wmts.imageFormat"
                control={control}
                render={({ field }) => (
                  <TextFieldWithHelp
                    labelKey="layers.wmts.imageFormat"
                    helpKey="layers.wmts.imageFormatHelp"
                    fullWidth
                    value={(field.value as string) ?? ""}
                    onChange={(event) => {
                      field.onChange(event.target.value);
                      rebuildTemplateUrl({ imageFormat: event.target.value });
                    }}
                    onBlur={field.onBlur}
                  />
                )}
              />
            </FormFieldRow>
          </SettingsSearchField>

          <SettingsSearchField
            labelKeys={["layers.wmts.requestEncoding"]}
            fields={["options.wmts.requestEncoding"]}
            synonyms={["rest", "kvp"]}
            {...search}
          >
            <FormFieldRow>
              <Controller
                name="options.wmts.requestEncoding"
                control={control}
                render={({ field }) => (
                  <SelectWithHelp
                    labelKey="layers.wmts.requestEncoding"
                    helpKey="layers.wmts.requestEncodingHelp"
                    {...field}
                    value={(field.value as string) || "REST"}
                    onChange={(event) => chooseEncoding(String(event.target.value))}
                  >
                    <MenuItem value="REST">{t("layers.wmts.encodingRest")}</MenuItem>
                    <MenuItem value="KVP">{t("layers.wmts.encodingKvp")}</MenuItem>
                    <MenuItem value="KVP_TEMPLATE">
                      {t("layers.wmts.encodingKvpTemplate")}
                    </MenuItem>
                  </SelectWithHelp>
                )}
              />
            </FormFieldRow>
          </SettingsSearchField>

          <SettingsSearchField
            labelKeys={["layers.wmts.dimensions"]}
            fields={["options.wmts.dimensions"]}
            synonyms={["format_options", "dpi"]}
            {...search}
          >
            <FormFieldRow fullWidth>
              <Controller
                name="options.wmts.dimensions"
                control={control}
                render={({ field }) => (
                  <TextFieldWithHelp
                    labelKey="layers.wmts.dimensions"
                    helpKey="layers.wmts.dimensionsHelp"
                    fullWidth
                    placeholder={t("layers.wmts.dimensionsPlaceholder")}
                    value={(field.value as string) ?? ""}
                    onChange={(event) => {
                      field.onChange(event.target.value);
                      rebuildTemplateUrl({ dimensions: event.target.value });
                    }}
                    onBlur={field.onBlur}
                  />
                )}
              />
            </FormFieldRow>
          </SettingsSearchField>

          <SettingsSearchField
            labelKeys={["layers.wmts.url"]}
            fields={["options.wmts.url"]}
            {...search}
          >
            <FormFieldRow fullWidth>
              <TextFieldWithHelp
                labelKey="layers.wmts.url"
                helpKey="layers.wmts.urlHelp"
                fullWidth
                helperText={
                  warning === "kvp"
                    ? t("layers.wmts.urlWarningKvp")
                    : warning === "template"
                      ? t("layers.wmts.urlWarningTemplate")
                      : undefined
                }
                {...register("options.wmts.url")}
              />
            </FormFieldRow>
          </SettingsSearchField>

          <SettingsSearchField
            labelKeys={["layers.wmts.origins"]}
            fields={["options.wmts.origins"]}
            {...search}
          >
            <FormFieldRow fullWidth>
              <TextFieldWithHelp
                labelKey="layers.wmts.origins"
                helpKey="layers.wmts.originsHelp"
                fullWidth
                {...register("options.wmts.origins")}
              />
            </FormFieldRow>
          </SettingsSearchField>
          <SettingsSearchField
            labelKeys={["layers.wmts.resolutions"]}
            fields={["options.wmts.resolutions"]}
            {...search}
          >
            <FormFieldRow fullWidth>
              <TextFieldWithHelp
                labelKey="layers.wmts.resolutions"
                helpKey="layers.wmts.resolutionsHelp"
                fullWidth
                {...register("options.wmts.resolutions")}
              />
            </FormFieldRow>
          </SettingsSearchField>
          <SettingsSearchField
            labelKeys={["layers.wmts.sizes"]}
            fields={["options.wmts.sizes"]}
            {...search}
          >
            <FormFieldRow fullWidth>
              <TextFieldWithHelp
                labelKey="layers.wmts.sizes"
                helpKey="layers.wmts.sizesHelp"
                fullWidth
                {...register("options.wmts.sizes")}
              />
            </FormFieldRow>
          </SettingsSearchField>
          <SettingsSearchField
            labelKeys={["layers.wmts.matrixIds"]}
            fields={["options.wmts.matrixIds"]}
            {...search}
          >
            <FormFieldRow newRow>
              <TextFieldWithHelp
                labelKey="layers.wmts.matrixIds"
                helpKey="layers.wmts.matrixIdsHelp"
                fullWidth
                {...register("options.wmts.matrixIds")}
              />
            </FormFieldRow>
          </SettingsSearchField>
          <SettingsSearchField
            labelKeys={["layers.wmts.tileSize"]}
            fields={["options.wmts.tileSize"]}
            {...search}
          >
            <FormFieldRow>
              <TextFieldWithHelp
                labelKey="layers.wmts.tileSize"
                helpKey="layers.wmts.tileSizeHelp"
                fullWidth
                {...register("options.wmts.tileSize")}
              />
            </FormFieldRow>
          </SettingsSearchField>

          <SettingsSearchField
            labelKeys={["layers.wmts.style"]}
            fields={["options.wmts.style"]}
            {...search}
          >
            <FormFieldRow>
              {capabilities && styles.length > 0 ? (
                <Controller
                  name="options.wmts.style"
                  control={control}
                  render={({ field }) => (
                    <SelectWithHelp
                      labelKey="layers.wmts.style"
                      helpKey="layers.wmts.styleHelp"
                      {...field}
                      value={(field.value as string) ?? ""}
                      onChange={(event) => {
                        const style = String(event.target.value);
                        setWmtsStyle(style);
                        const legend = styles.find((item) => item.id === style)?.legendUrl;
                        fillIfEmpty("legendUrl", legend ?? "");
                      }}
                      displayEmpty
                    >
                      {styles.map((style) => (
                        <MenuItem key={style.id || "(empty)"} value={style.id}>
                          {styleLabel(style)}
                        </MenuItem>
                      ))}
                    </SelectWithHelp>
                  )}
                />
              ) : (
                <TextFieldWithHelp
                  labelKey="layers.wmts.style"
                  helpKey="layers.wmts.styleHelp"
                  fullWidth
                  {...register("options.wmts.style")}
                />
              )}
            </FormFieldRow>
          </SettingsSearchField>

          <SettingsSearchField
            labelKeys={["layers.wmts.crossOrigin"]}
            fields={["options.wmts.crossOrigin"]}
            synonyms={["cors"]}
            {...search}
          >
            <FormFieldRow>
              <Controller
                name="options.wmts.crossOrigin"
                control={control}
                render={({ field }) => (
                  <SelectWithHelp
                    labelKey="layers.wmts.crossOrigin"
                    helpKey="layers.wmts.crossOriginHelp"
                    {...field}
                    value={(field.value as string) ?? ""}
                    displayEmpty
                  >
                    <MenuItem value="">{t("layers.wmts.crossOriginUnset")}</MenuItem>
                    <MenuItem value="anonymous">anonymous</MenuItem>
                    <MenuItem value="use-credentials">use-credentials</MenuItem>
                  </SelectWithHelp>
                )}
              />
            </FormFieldRow>
          </SettingsSearchField>

          <SettingsSearchField
            labelKeys={["layers.wmts.rotateMap"]}
            fields={["options.wmts.rotateMap"]}
            {...search}
          >
            <FormFieldRow>
              <Controller
                name="options.wmts.rotateMap"
                control={control}
                render={({ field }) => (
                  <SelectWithHelp
                    labelKey="layers.wmts.rotateMap"
                    helpKey="layers.wmts.rotateMapHelp"
                    {...field}
                    value={(field.value as string) || "n"}
                  >
                    <MenuItem value="n">{t("layers.wmts.north")}</MenuItem>
                    <MenuItem value="e">{t("layers.wmts.east")}</MenuItem>
                    <MenuItem value="s">{t("layers.wmts.south")}</MenuItem>
                    <MenuItem value="w">{t("layers.wmts.west")}</MenuItem>
                  </SelectWithHelp>
                )}
              />
            </FormFieldRow>
          </SettingsSearchField>
        </FormFieldGrid>

        <Box sx={{ mt: 2 }} data-form-wide="">
          <Typography variant="subtitle1" sx={{ mb: 1 }}>
            {t("layers.wmts.highDpi")}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            {t("layers.wmts.highDpiIntro")}
          </Typography>
          {candidates.length > 0 ? (
            <Box sx={{ mb: 2 }}>
              <Typography variant="body2" sx={{ mb: 1 }}>
                {t("layers.wmts.detected")}
              </Typography>
              {candidates.map((candidate) => (
                <Box
                  key={candidate.matrixSet}
                  sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1 }}
                >
                  <Typography variant="body2">
                    {`${candidate.matrixSet} (x${candidate.minPixelRatio})`}
                  </Typography>
                  <Button
                    type="button"
                    size="small"
                    variant="outlined"
                    startIcon={<AddIcon />}
                    onClick={() =>
                      append(
                        highDpiRowForCandidate(
                          capabilities!,
                          layerId,
                          candidate,
                          wmts?.dimensions ?? "",
                        ),
                      )
                    }
                  >
                    {t("layers.wmts.add")}
                  </Button>
                </Box>
              ))}
            </Box>
          ) : null}
          {fields.map((field, index) => {
            const row = field as WmtsHighDpiFormRow & { id: string };
            const factor = highDpiTileFactor(row, wmts?.tileSize ?? "");
            return (
              <FormAccordion
                key={field.id}
                title={row.matrixSet || t("layers.wmts.highDpiTier")}
                titleDetail={factor > 1 ? `${factor}x` : undefined}
                bordered
              >
                <FormFieldGrid>
                  <FormFieldRow>
                    <TextFieldWithHelp
                      labelKey="layers.wmts.minPixelRatio"
                      helpKey="layers.wmts.minPixelRatioHelp"
                      type="number"
                      fullWidth
                      slotProps={{ htmlInput: { step: 1, min: 1 } }}
                      {...register(`options.wmts.highDpiVariants.${index}.minPixelRatio`)}
                    />
                  </FormFieldRow>
                  <FormFieldRow>
                    {capabilities && matrixNames.length > 0 ? (
                      <Controller
                        name={`options.wmts.highDpiVariants.${index}.matrixSet`}
                        control={control}
                        render={({ field: matrixField }) => (
                          <SelectWithHelp
                            labelKey="layers.wmts.matrixSet"
                            helpKey="layers.wmts.matrixSetHelp"
                            {...matrixField}
                            value={(matrixField.value as string) ?? ""}
                            onChange={(event) => {
                              const name = String(event.target.value);
                              const geometry = matrixGeometry(capabilities, layerId, name);
                              const current =
                                (getValues(
                                  `options.wmts.highDpiVariants.${index}`,
                                ) as WmtsHighDpiFormRow | undefined) ??
                                emptyHighDpiRow();
                              update(index, {
                                ...current,
                                matrixSet: name,
                                origins: geometry?.origins ?? current.origins,
                                resolutions: geometry?.resolutions ?? current.resolutions,
                                matrixIds: geometry?.matrixIds ?? current.matrixIds,
                                sizes: geometry?.sizes ?? current.sizes,
                                tileSize: geometry?.tileSize ?? current.tileSize,
                              });
                            }}
                            displayEmpty
                          >
                            <MenuItem value="">{t("layers.wmts.chooseMatrixSet")}</MenuItem>
                            {withCurrent(
                              activeLayer?.matrixSets ??
                                capabilities.matrixSets.map((item) => item.id),
                              String(matrixField.value ?? ""),
                            ).map((name) => (
                              <MenuItem key={name} value={name}>
                                {name}
                              </MenuItem>
                            ))}
                          </SelectWithHelp>
                        )}
                      />
                    ) : (
                      <TextFieldWithHelp
                        labelKey="layers.wmts.matrixSet"
                        helpKey="layers.wmts.matrixSetHelp"
                        fullWidth
                        {...register(`options.wmts.highDpiVariants.${index}.matrixSet`)}
                      />
                    )}
                  </FormFieldRow>
                  <FormFieldRow fullWidth>
                    <TextFieldWithHelp
                      labelKey="layers.wmts.origins"
                      helpKey="layers.wmts.originsHelp"
                      fullWidth
                      {...register(`options.wmts.highDpiVariants.${index}.origins`)}
                    />
                  </FormFieldRow>
                  <FormFieldRow fullWidth>
                    <TextFieldWithHelp
                      labelKey="layers.wmts.resolutions"
                      helpKey="layers.wmts.resolutionsHelp"
                      fullWidth
                      {...register(`options.wmts.highDpiVariants.${index}.resolutions`)}
                    />
                  </FormFieldRow>
                  <FormFieldRow fullWidth>
                    <TextFieldWithHelp
                      labelKey="layers.wmts.matrixIds"
                      helpKey="layers.wmts.matrixIdsHelp"
                      fullWidth
                      {...register(`options.wmts.highDpiVariants.${index}.matrixIds`)}
                    />
                  </FormFieldRow>
                  <FormFieldRow fullWidth>
                    <TextFieldWithHelp
                      labelKey="layers.wmts.sizes"
                      helpKey="layers.wmts.sizesHelp"
                      fullWidth
                      {...register(`options.wmts.highDpiVariants.${index}.sizes`)}
                    />
                  </FormFieldRow>
                  <FormFieldRow>
                    <TextFieldWithHelp
                      labelKey="layers.wmts.tileSize"
                      helpKey="layers.wmts.tileSizeHelp"
                      fullWidth
                      {...register(`options.wmts.highDpiVariants.${index}.tileSize`)}
                    />
                  </FormFieldRow>
                  <FormFieldRow fullWidth>
                    <TextFieldWithHelp
                      labelKey="layers.wmts.dimensions"
                      helpKey="layers.wmts.dimensionsHelp"
                      fullWidth
                      placeholder={t("layers.wmts.dimensionsPlaceholder")}
                      {...register(`options.wmts.highDpiVariants.${index}.dimensions`)}
                    />
                  </FormFieldRow>
                  <FormFieldRow fullWidth>
                    <Typography variant="body2" color="text.secondary">
                      {factor > 1
                        ? t("layers.wmts.density", { factor })
                        : t("layers.wmts.noDensity")}
                    </Typography>
                    <IconButton
                      type="button"
                      color="error"
                      aria-label={t("layers.wmts.removeTier")}
                      onClick={() => remove(index)}
                    >
                      <DeleteIcon />
                    </IconButton>
                  </FormFieldRow>
                </FormFieldGrid>
              </FormAccordion>
            );
          })}
          <Button
            type="button"
            variant="outlined"
            startIcon={<AddIcon />}
            onClick={() => append(emptyHighDpiRow(wmts?.dimensions ?? ""))}
          >
            {t("layers.wmts.addManual")}
          </Button>
        </Box>
      </FormPanel>
    </SearchablePanel>
  );
}
