import { useState, useRef, useEffect, type FormEvent, type MouseEvent } from "react";
import { useTranslation, Trans } from "react-i18next";
import Page from "../../layouts/root/components/page";
import { Controller, FieldValues, useForm, useWatch } from "react-hook-form";
import {
  useTheme,
  Button,
  TextField,
  Select,
  MenuItem,
  InputLabel,
  FormControl,
  Box,
  Alert,
  CircularProgress,
  Typography,
  Checkbox,
  FormControlLabel,
  FormGroup,
} from "@mui/material";
import SettingsIcon from "@mui/icons-material/Settings";
import LayersIcon from "@mui/icons-material/Layers";
import TuneIcon from "@mui/icons-material/Tune";
import ManageSearchIcon from "@mui/icons-material/ManageSearch";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlined";
import SearchablePanel from "../../components/form-components/searchable-panel";
import { SettingsSearchField } from "../../components/form-components/searchable-field";
import { SettingsSearchTermProvider } from "../../components/form-components/settings-search-context";
import { settingsSearchHiddenSx } from "../../components/form-components/settings-search";
import { SettingsSearchBox } from "../../components/form-components/settings-search-box";
import { useSettingsSearchLabels } from "../../hooks/use-settings-search-labels";
import {
  useServiceById,
  useUpdateService,
  useDeleteService,
  useLayerCountByServiceId,
  SERVICE_TYPE,
  ServiceUpdateInput,
  serverTypes,
  versions,
  imageFormats,
  useProjections,
  useServiceCapabilities,
} from "../../api/services";
import { getDeleteServiceErrorMessage } from "../../api/services/error-messages";
import {
  SelectWithHelp,
  TextFieldWithHelp,
} from "../../components/form-components/field-label-with-help";
import { FieldLabelWithHelp } from "../../components/form-components/field-help-tooltip";
import AvailabilityStatus from "../../components/availability/availability-status";
import {
  availabilityOf,
  fromDateTimeLocal,
  hasValidPeriod,
  toDateTimeLocal,
} from "../../lib/availability";
import FormFieldGrid, { FormFieldRow } from "../../components/form-components/form-field-grid";
import { SettingsPageTabs } from "../../components/settings-page-tabs";
import UnsavedChangesGuard from "../../components/unsaved-changes-guard";
import FormContainer from "../../components/form-components/form-container";
import FormPanel from "../../components/form-components/form-panel";
import DialogWrapper from "../../components/flexible-dialog";
import LayersGrid from "./layers-grid";
import ServiceUsagePanel from "./service-usage-panel";
import { toast } from "react-toastify";
import FormActionPanel from "../../components/form-action-panel";
import { useUndoStack } from "../../components/undo/use-undo-stack";
import { useFormHistory } from "../../components/undo/use-form-history";
import { isSavedHere } from "../../api/saved-here";
import { SquareSpinnerComponent } from "../../components/progress/square-progress";
import useAppStateStore from "../../store/use-app-state-store";
import { useParams, Link, useNavigate, useSearchParams } from "react-router";

const SERVICE_PAGE_TABS = [
  {
    key: "settings",
    labelKey: "common.settings",
    icon: <SettingsIcon />,
  },
  {
    key: "display",
    labelKey: "layers.display",
    icon: <TuneIcon />,
  },
  {
    key: "layers",
    labelKey: "services.publishedLayers",
    icon: <LayersIcon />,
  },
  {
    key: "search",
    labelKey: "common.searchSettings",
    icon: <ManageSearchIcon />,
  },
] as const;

export default function ServiceSettings() {
  const formRef = useRef<HTMLFormElement | null>(null);
  const navigate = useNavigate();
  const { palette } = useTheme();
  const { t } = useTranslation();
  const settingsSearchLabels = useSettingsSearchLabels();
  const { serviceId } = useParams<{ serviceId: string }>();
  const { data: service, isError, isLoading } = useServiceById(serviceId ?? "");
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = (searchParams.get("tab") ?? "settings") as
    | "settings"
    | "display"
    | "layers"
    | "search";
  const showSearchUi = activeTab === "search";
  const showSettingsPanels = activeTab === "settings" || activeTab === "search";
  const showDisplayPanels = activeTab === "display" || activeTab === "search";
  const setActiveTab = (tab: string) =>
    setSearchParams({ tab }, { replace: true });
  const searchResultsRef = useRef<HTMLDivElement>(null);
  // Filtering happens in the DOM (see SettingsSearchBox), so the form never
  // re-renders as the user types.
  const settingsSearchTerm = "";
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [dialogUrl, setDialogUrl] = useState("");
  const [dialogServiceType, setDialogServiceType] = useState("");
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [deleteConfirmName, setDeleteConfirmName] = useState("");

  const { data: projections } = useProjections();
  const epsgProjections =
    projections?.filter((projection) => projection.code.startsWith("EPSG:")) ??
    [];
  const epsgProjectionsMap = epsgProjections?.map((projection) => ({
    title: projection.code,
    value: projection.code,
  }));
  const { mutateAsync: updateService, status: updateStatus } =
    useUpdateService();
  const { mutateAsync: removeService, isPending: isDeletingService } =
    useDeleteService();
  const { data: layerCountByService } = useLayerCountByServiceId(
    serviceId ?? "",
  );
  const count = layerCountByService?.count ?? 0;
  const { defaultCoordinates } = useAppStateStore.getState();
  const capabilitiesType =
    service?.type === SERVICE_TYPE.WMS
      ? SERVICE_TYPE.WMS
      : service?.type === SERVICE_TYPE.WMTS
        ? SERVICE_TYPE.WMTS
        : service?.type === SERVICE_TYPE.WFS
          ? SERVICE_TYPE.WFS
          : service?.type === SERVICE_TYPE.WFST
            ? SERVICE_TYPE.WFS
            : service?.type === SERVICE_TYPE.VECTOR
              ? SERVICE_TYPE.WFS
              : service?.type;
  const {
    layers: getCapLayers,
    workspaces: getCapWorkspaces,
    layerInfo: getCapLayerInfo,
    projections: serviceProjections,
    isError: layersError,
    isLoading: layersLoading,
    isSlow: layersSlow,
    refetch: refetchLayers,
  } = useServiceCapabilities({
    baseUrl: service?.url ?? "",
    type: capabilitiesType,
  });

  const form = useForm<FieldValues>({
    mode: "onChange",
    reValidateMode: "onChange",
  });
  const {
    register,
    handleSubmit,
    control,
    setValue,
    getValues,
    reset,
    formState: { errors, isDirty },
  } = form;

  const history = useUndoStack({
    itemKey: serviceId,
    place: activeTab,
    onReveal: setActiveTab,
    disabled: updateStatus === "pending",
  });
  useFormHistory(form, history, {
    savedAt: service?.lastSavedDate,
    savedHere: (at) => isSavedHere(`service:${serviceId}`, at),
  });

  // Reset form with service data when it loads
  useEffect(() => {
    if (service) {
      reset({
        name: service.name ?? "",
        url: service.url ?? "",
        type: service.type ?? "",
        serverType: service.serverType ?? "",
        version: service.version ?? "",
        imageFormat: service.imageFormat ?? "",
        workspace: service.workspace ?? "All",
        getMapUrl: service.getMapUrl ?? "",
        comment: service.comment ?? "",
        projection: {
          code: service.projection?.code ?? "",
        },
        metadata: {
          description: service.metadata?.description ?? "",
          owner: service.metadata?.owner ?? "",
        },
        options: {
          visible: service.options?.visible !== "false",
          visibleFrom: toDateTimeLocal(service.options?.visibleFrom),
          visibleUntil: toDateTimeLocal(service.options?.visibleUntil),
        },
      });
    }
  }, [service, reset]);

  // Saving waits until "Tillgänglig till" lies after "Tillgänglig från".
  const [watchVisible, watchVisibleFrom, watchVisibleUntil] = useWatch({
    control,
    name: ["options.visible", "options.visibleFrom", "options.visibleUntil"],
  }) as [unknown, unknown, unknown];
  const availabilityPeriodValid = hasValidPeriod(
    availabilityOf({
      visible: watchVisible,
      visibleFrom: watchVisibleFrom,
      visibleUntil: watchVisibleUntil,
    }),
  );

  // The chosen coordinate system against those the service's capabilities list.
  const projectionCode = useWatch({ control, name: "projection.code" }) as
    string | undefined;
  const projectionUnlisted =
    Boolean(projectionCode) &&
    serviceProjections.length > 0 &&
    !serviceProjections.includes(projectionCode ?? "");
  const listedProjections = defaultCoordinates.filter((code) =>
    serviceProjections.includes(code),
  );
  // Ours that the service lists; all ours while it hasn't said or lists none
  // of them. The saved one and the one picked stay choosable; the notice
  // below tells when the service doesn't list them.
  const shownProjections =
    listedProjections.length > 0 ? listedProjections : defaultCoordinates;
  const projectionChoices = [
    ...new Set(
      [...shownProjections, service?.projection?.code, projectionCode].filter(
        (code): code is string => Boolean(code),
      ),
    ),
  ];
  // A WMS draws in the systems it lists. A WFS may deliver in others too:
  // some servers reproject on request, others refuse.
  const listIsBinding = capabilitiesType !== SERVICE_TYPE.WFS;

  const handleDialogOpen = () => {
    setIsDialogOpen(true);
    setDialogUrl((getValues("url") as string) || (service?.url ?? ""));
    setDialogServiceType(
      (getValues("type") as string) || (service?.type ?? ""),
    );
  };

  const handleDialogClose = () => {
    setIsDialogOpen(false);
  };

  const handleSaveUrl = () => {
    setValue("url", dialogUrl, { shouldDirty: true });
    setValue("type", dialogServiceType, { shouldDirty: true });
    handleDialogClose();
  };

  const handleExternalSubmit = () => {
    if (formRef.current) {
      formRef.current.requestSubmit();
    }
  };

  const handleDeleteClick = (event: MouseEvent<HTMLButtonElement>) => {
    if (isDeletingService) return;
    event.preventDefault();
    event.stopPropagation();
    setDeleteConfirmName("");
    setIsDeleteDialogOpen(true);
  };

  const handleCloseDeleteDialog = () => {
    if (isDeletingService) return;
    setIsDeleteDialogOpen(false);
    setDeleteConfirmName("");
  };

  const isDeleteConfirmNameMatching =
    Boolean(service?.name) && deleteConfirmName === service?.name;

  const handleConfirmDelete = async () => {
    if (!service?.id || !isDeleteConfirmNameMatching) return;
    try {
      await removeService(service.id);
      toast.success(
        t("services.deleteServiceSuccess", { name: service.name }),
        {
          position: "bottom-left",
          theme: palette.mode,
          hideProgressBar: true,
        },
      );
      handleCloseDeleteDialog();
      void navigate("/services");
    } catch (error) {
      console.error("Failed to delete service:", error);
      toast.error(getDeleteServiceErrorMessage(error, t, service.name), {
        position: "bottom-left",
        theme: palette.mode,
        hideProgressBar: true,
      });
    }
  };

  const handleUpdateService = async (serviceData: ServiceUpdateInput) => {
    if (!availabilityPeriodValid) return;
    try {
      const payload = {
        name: serviceData.name,
        url: serviceData.url,
        type: serviceData.type,
        serverType: serviceData.serverType,
        version: serviceData.version,
        imageFormat: serviceData.imageFormat,
        workspace: serviceData.workspace,
        getMapUrl: serviceData.getMapUrl,
        comment: serviceData.comment,
        projection: {
          code: serviceData.projection?.code,
        },
        metadata: {
          description: serviceData.metadata?.description,
          owner: serviceData.metadata?.owner,
        },
        options: {
          // Only an unticked box makes the service unavailable.
          visible: serviceData.options?.visible === false ? "false" : "true",
          visibleFrom: fromDateTimeLocal(serviceData.options?.visibleFrom),
          visibleUntil: fromDateTimeLocal(serviceData.options?.visibleUntil),
        },
      };
      await updateService({
        serviceId: service?.id ?? "",
        data: payload,
      });
      toast.success(
        t("services.updateServiceSuccess", { name: serviceData.name }),
        {
          position: "bottom-left",
          theme: palette.mode,
          hideProgressBar: true,
        },
      );
    } catch (error) {
      console.error("Failed to update service:", error);
      toast.error(t("services.updateServiceFailed", { name: service?.name }), {
        position: "bottom-left",
        theme: palette.mode,
        hideProgressBar: true,
      });
    }
  };
  // TODO?: Add delete service
  /*
  const handleDeleteService = async () => {
    if (!isLoading && service?.id) {
      try {
        await deleteService(service.id);
        toast.success(
          t("services.deleteServiceSuccess", { name: service.name }),
          {
            position: "bottom-left",
            theme: palette.mode,
            hideProgressBar: true,
          }
        );
      } catch (error) {
        console.error("Deletion failed:", error);
        toast.error(t("services.deleteServiceFailed", { name: service.name }), {
          position: "bottom-left",
          theme: palette.mode,
          hideProgressBar: true,
        });
      }
    } else {
      console.error("Service data is still loading or unavailable.");
    }
  };
*/
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void handleSubmit((data: FieldValues) => {
      const serviceData = data as ServiceUpdateInput;
      void handleUpdateService(serviceData);
    })(e);
  };

  if (isLoading) {
    return <SquareSpinnerComponent />;
  }

  if (isError) {
    return (
      <Page title={t("common.settings")}>
        <Alert severity="error" sx={{ mb: 2 }}>
          {t("services.loadServiceFailed")}
        </Alert>
        <Button
          component={Link}
          to="/services"
          variant="contained"
          color="primary"
        >
          {t("services.backToServices")}
        </Button>
      </Page>
    );
  }

  if (!service) {
    return (
      <Page title={t("common.settings")}>
        <Alert severity="warning" sx={{ mb: 2 }}>
          {t("services.serviceNotFound")}
        </Alert>
        <Button
          component={Link}
          to="/services"
          variant="contained"
          color="primary"
        >
          {t("services.backToServices")}
        </Button>
      </Page>
    );
  }

  return (
    <Page
      title={
        service?.name
          ? `${t("common.settings")} - ${service.name}`
          : t("common.settings")
      }
    >
      <FormActionPanel
        cancelTo={"/services"}
        updateStatus={updateStatus}
        onUpdate={handleExternalSubmit}
        saveButtonText={t("common.dialog.saveBtn")}
        createdBy={service?.createdBy}
        createdDate={service?.createdDate}
        lastSavedBy={service?.lastSavedBy}
        lastSavedDate={service?.lastSavedDate}
        isDirty={isDirty && availabilityPeriodValid}
        history={history}
        warning={
          <Box sx={{ mt: 1 }}>
            <Button
              variant="outlined"
              color="error"
              startIcon={<DeleteOutlineIcon />}
              onClick={handleDeleteClick}
              disabled={isDeletingService}
              sx={{
                width: "100%",
                justifyContent: "center",
                borderStyle: "dashed",
              }}
            >
              {t("common.delete")}
            </Button>
          </Box>
        }
      >
        <SettingsPageTabs
          value={activeTab}
          onChange={setActiveTab}
          tabs={[...SERVICE_PAGE_TABS]}
        />
        <FormContainer formRef={formRef} onSubmit={onSubmit} noValidate={false}>
          <SettingsSearchBox
            active={showSearchUi}
            resultsRef={searchResultsRef}
          />
          <Box
            ref={searchResultsRef}
            sx={showSearchUi ? settingsSearchHiddenSx : undefined}
          >
          <SettingsSearchTermProvider term={showSearchUi ? "" : null}>
          <Box sx={{ display: showSettingsPanels ? "block" : "none" }}>
            <SearchablePanel
              panelTitleKeywords={settingsSearchLabels("common.information")}
              keywords={[
                ...settingsSearchLabels(
                  "common.name",
                  "common.serviceType",
                  "services.description",
                ),
                "namn",
                "name",
                "tjänst",
                "tjänsttyp",
                "beskrivning",
                "kommentar",
              ]}
              fields={["name", "type", "comment"]}
              allValues={showSearchUi ? getValues() : undefined}
              searchTerm={settingsSearchTerm}
            >
              <FormPanel title={t("common.information")}>
                <FormFieldGrid>
                  <SettingsSearchField
                    labelKeys={["common.name"]}
                    fields={["name"]}
                    synonyms={["namn", "name"]}
                    searchTerm={settingsSearchTerm}
                    allValues={showSearchUi ? getValues() : undefined}
                  >
                    <FormFieldRow>
                      <TextFieldWithHelp
                        labelKey="common.name"
                        helpKey="services.help.name"
                        fullWidth
                        {...register("name", {
                          required: `${t("common.required")}`,
                        })}
                        error={!!errors.name}
                        helperText={
                          (errors.name as { message?: string } | undefined)
                            ?.message
                        }
                      />
                    </FormFieldRow>
                  </SettingsSearchField>
                  <SettingsSearchField
                    labelKeys={["common.serviceType"]}
                    fields={["type"]}
                    synonyms={["tjänsttyp", "service type"]}
                    searchTerm={settingsSearchTerm}
                    allValues={showSearchUi ? getValues() : undefined}
                  >
                    <FormFieldRow>
                      <TextFieldWithHelp
                        labelKey="common.serviceType"
                        helpKey="services.help.type"
                        fullWidth
                        slotProps={{ input: { readOnly: true } }}
                        {...register("type")}
                      />
                    </FormFieldRow>
                  </SettingsSearchField>
                  <SettingsSearchField
                    labelKeys={["services.description"]}
                    fields={["comment"]}
                    synonyms={["beskrivning", "kommentar", "comment"]}
                    searchTerm={settingsSearchTerm}
                    allValues={showSearchUi ? getValues() : undefined}
                  >
                    <FormFieldRow>
                      <TextFieldWithHelp
                        labelKey="services.description"
                        helpKey="services.help.comment"
                        fullWidth
                        multiline
                        rows={3}
                        {...register("comment")}
                      />
                    </FormFieldRow>
                  </SettingsSearchField>
                </FormFieldGrid>
              </FormPanel>
            </SearchablePanel>

            <SearchablePanel
              panelTitleKeywords={settingsSearchLabels("services.availability")}
              keywords={[
                ...settingsSearchLabels(
                  "services.available",
                  "services.availableFrom",
                  "services.availableUntil",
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
              ]}
              allValues={showSearchUi ? getValues() : undefined}
              searchTerm={settingsSearchTerm}
            >
              <FormPanel title={t("services.availability")}>
                <FormFieldGrid columns={2}>
                  <SettingsSearchField
                    labelKeys={["services.available"]}
                    fields={["options.visible"]}
                    searchTerm={settingsSearchTerm}
                    allValues={showSearchUi ? getValues() : undefined}
                  >
                    <FormFieldRow fullWidth>
                      <FormGroup>
                        <Controller
                          name="options.visible"
                          control={control}
                          render={({ field }) => (
                            <FormControlLabel
                              control={
                                <Checkbox
                                  checked={Boolean(field.value as boolean)}
                                  onChange={(e) =>
                                    field.onChange(e.target.checked)
                                  }
                                />
                              }
                              label={
                                <FieldLabelWithHelp
                                  label={t("services.available")}
                                  help={t("services.help.available")}
                                />
                              }
                            />
                          )}
                        />
                      </FormGroup>
                    </FormFieldRow>
                  </SettingsSearchField>
                  <SettingsSearchField
                    labelKeys={["services.availableFrom"]}
                    fields={["options.visibleFrom"]}
                    searchTerm={settingsSearchTerm}
                    allValues={showSearchUi ? getValues() : undefined}
                  >
                    <FormFieldRow>
                      <TextFieldWithHelp
                        labelKey="services.availableFrom"
                        helpKey="services.help.availableFrom"
                        type="datetime-local"
                        fullWidth
                        {...register("options.visibleFrom")}
                      />
                    </FormFieldRow>
                  </SettingsSearchField>
                  <SettingsSearchField
                    labelKeys={["services.availableUntil"]}
                    fields={["options.visibleUntil"]}
                    searchTerm={settingsSearchTerm}
                    allValues={showSearchUi ? getValues() : undefined}
                  >
                    <FormFieldRow>
                      <TextFieldWithHelp
                        labelKey="services.availableUntil"
                        helpKey="services.help.availableUntil"
                        type="datetime-local"
                        fullWidth
                        {...register("options.visibleUntil")}
                      />
                    </FormFieldRow>
                  </SettingsSearchField>
                  <FormFieldRow fullWidth>
                    <AvailabilityStatus control={control} />
                  </FormFieldRow>
                </FormFieldGrid>
              </FormPanel>
            </SearchablePanel>

            <SearchablePanel
              panelTitleKeywords={settingsSearchLabels("common.connection")}
              keywords={[
                ...settingsSearchLabels(
                  "common.serverType",
                  "services.url",
                  "services.workspace",
                ),
                "anslutning",
                "connection",
                "url",
                "servertyp",
                "arbetsområde",
                "workspace",
              ]}
              fields={["url", "serverType", "workspace"]}
              allValues={showSearchUi ? getValues() : undefined}
              searchTerm={settingsSearchTerm}
            >
              <FormPanel title={t("common.connection")}>
                <FormFieldGrid>
                  <SettingsSearchField
                    labelKeys={["common.serverType"]}
                    fields={["serverType"]}
                    synonyms={["servertyp", "server type"]}
                    searchTerm={settingsSearchTerm}
                    allValues={showSearchUi ? getValues() : undefined}
                  >
                    <FormFieldRow>
                      <Controller
                        name="serverType"
                        control={control}
                        rules={{ required: `${t("common.required")}` }}
                        render={({ field }) => (
                          <SelectWithHelp
                            labelKey="common.serverType"
                            helpKey="services.help.serverType"
                            error={!!errors.serverType}
                            {...field}
                            value={(field.value as string) ?? ""}
                          >
                            {serverTypes.map((s) => (
                              <MenuItem key={s.value} value={s.value}>
                                {s.title}
                              </MenuItem>
                            ))}
                          </SelectWithHelp>
                        )}
                      />
                    </FormFieldRow>
                  </SettingsSearchField>
                  <SettingsSearchField
                    labelKeys={["services.workspace"]}
                    fields={["workspace"]}
                    synonyms={["arbetsområde", "workspace"]}
                    searchTerm={settingsSearchTerm}
                    allValues={showSearchUi ? getValues() : undefined}
                  >
                    <FormFieldRow>
                      <Controller
                        name="workspace"
                        control={control}
                        render={({ field }) => (
                          <SelectWithHelp
                            labelKey="services.workspace"
                            helpKey="services.help.workspace"
                            {...field}
                            value={(field.value as string) ?? ""}
                          >
                            <MenuItem value="All">{t("common.all")}</MenuItem>
                            {(getCapWorkspaces ?? []).map((w) => (
                              <MenuItem key={w} value={w}>
                                {w}
                              </MenuItem>
                            ))}
                          </SelectWithHelp>
                        )}
                      />
                    </FormFieldRow>
                  </SettingsSearchField>
                  <SettingsSearchField
                    labelKeys={["services.url"]}
                    fields={["url"]}
                    searchTerm={settingsSearchTerm}
                    allValues={showSearchUi ? getValues() : undefined}
                  >
                    <FormFieldRow fullWidth>
                      <TextFieldWithHelp
                        labelKey="services.url"
                        helpKey="services.help.url"
                        fullWidth
                        disabled
                        {...register("url")}
                        slotProps={{
                          input: {
                            endAdornment: (
                              <Button
                                sx={{
                                  color: palette.primary.main,
                                  fontWeight: 600,
                                }}
                                size="small"
                                onClick={handleDialogOpen}
                              >
                                {t("services.url.btnLabel")}
                              </Button>
                            ),
                          },
                        }}
                      />
                    </FormFieldRow>
                  </SettingsSearchField>
                </FormFieldGrid>
              </FormPanel>
            </SearchablePanel>
          </Box>

          <Box sx={{ display: showDisplayPanels ? "block" : "none" }}>
            <SearchablePanel
              panelTitleKeywords={settingsSearchLabels(
                "services.settings.request",
              )}
              keywords={[
                ...settingsSearchLabels(
                  "services.getMapUrl",
                  "services.version",
                  "services.imageFormats",
                  "services.coordinateSystem",
                ),
                "förfrågan",
                "request",
                "getmap",
                "bildformat",
                "projektion",
                "projection",
              ]}
              fields={[
                "getMapUrl",
                "version",
                "imageFormat",
                "projection.code",
              ]}
              allValues={showSearchUi ? getValues() : undefined}
              searchTerm={settingsSearchTerm}
            >
              <FormPanel title={t("services.settings.request")}>
                <FormFieldGrid>
                  <SettingsSearchField
                    labelKeys={["services.getMapUrl"]}
                    fields={["getMapUrl"]}
                    synonyms={["getmap", "url"]}
                    searchTerm={settingsSearchTerm}
                    allValues={showSearchUi ? getValues() : undefined}
                  >
                    <FormFieldRow>
                      <TextFieldWithHelp
                        labelKey="services.getMapUrl"
                        helpKey="services.help.getMapUrl"
                        fullWidth
                        {...register("getMapUrl")}
                      />
                    </FormFieldRow>
                  </SettingsSearchField>
                  <SettingsSearchField
                    labelKeys={["services.version"]}
                    fields={["version"]}
                    searchTerm={settingsSearchTerm}
                    allValues={showSearchUi ? getValues() : undefined}
                  >
                    <FormFieldRow>
                      <Controller
                        name="version"
                        control={control}
                        rules={{ required: `${t("common.required")}` }}
                        render={({ field }) => (
                          <SelectWithHelp
                            labelKey="services.version"
                            helpKey="services.help.version"
                            error={!!errors.version}
                            {...field}
                            value={(field.value as string) ?? ""}
                          >
                            {versions.map((v) => (
                              <MenuItem key={v.value} value={v.value}>
                                {v.title}
                              </MenuItem>
                            ))}
                          </SelectWithHelp>
                        )}
                      />
                    </FormFieldRow>
                  </SettingsSearchField>
                  <SettingsSearchField
                    labelKeys={["services.imageFormats"]}
                    fields={["imageFormat"]}
                    synonyms={["bildformat", "image format"]}
                    searchTerm={settingsSearchTerm}
                    allValues={showSearchUi ? getValues() : undefined}
                  >
                    <FormFieldRow>
                      <Controller
                        name="imageFormat"
                        control={control}
                        render={({ field }) => (
                          <SelectWithHelp
                            labelKey="services.imageFormats"
                            helpKey="services.help.imageFormat"
                            {...field}
                            value={(field.value as string) ?? ""}
                          >
                            {imageFormats.map((f) => (
                              <MenuItem key={f.value} value={f.value}>
                                {f.title}
                              </MenuItem>
                            ))}
                          </SelectWithHelp>
                        )}
                      />
                    </FormFieldRow>
                  </SettingsSearchField>
                  <SettingsSearchField
                    labelKeys={["services.coordinateSystem"]}
                    fields={["projection.code"]}
                    synonyms={["koordinatsystem", "projektion", "projection"]}
                    searchTerm={settingsSearchTerm}
                    allValues={showSearchUi ? getValues() : undefined}
                  >
                    <FormFieldRow>
                      <Controller
                        name="projection.code"
                        control={control}
                        render={({ field }) => (
                          <SelectWithHelp
                            labelKey="services.coordinateSystem"
                            helpKey="services.help.projection"
                            {...field}
                            value={(field.value as string) ?? ""}
                          >
                            {projectionChoices.map((value) => {
                              const opt = epsgProjectionsMap?.find(
                                (p) => p.value === value,
                              );
                              return (
                                <MenuItem
                                  key={value}
                                  value={opt?.value ?? value}
                                >
                                  {opt?.title ?? value}
                                </MenuItem>
                              );
                            })}
                          </SelectWithHelp>
                        )}
                      />
                    </FormFieldRow>
                  </SettingsSearchField>
                  {projectionUnlisted ? (
                    <FormFieldRow fullWidth>
                      <Alert severity={listIsBinding ? "warning" : "info"}>
                        {listedProjections.length > 0
                          ? t("services.projectionNotListed", {
                              code: projectionCode,
                              listed: listedProjections.join(", "),
                            })
                          : t("services.projectionNoneListed", {
                              code: projectionCode,
                            })}
                        {listIsBinding
                          ? null
                          : ` ${t("services.projectionWfsMayStillDeliver")}`}
                      </Alert>
                    </FormFieldRow>
                  ) : null}
                </FormFieldGrid>
              </FormPanel>
            </SearchablePanel>

            <SearchablePanel
              panelTitleKeywords={settingsSearchLabels("common.infobutton")}
              keywords={[
                ...settingsSearchLabels(
                  "services.owner",
                  "services.layerDescription",
                ),
                "infoknapp",
                "ägare",
                "owner",
                "beskrivning",
                "metadata",
              ]}
              fields={["metadata.owner", "metadata.description"]}
              allValues={showSearchUi ? getValues() : undefined}
              searchTerm={settingsSearchTerm}
            >
              <FormPanel title={t("common.infobutton")}>
                <FormFieldGrid>
                  <SettingsSearchField
                    labelKeys={["services.owner"]}
                    fields={["metadata.owner"]}
                    synonyms={["ägare", "owner"]}
                    searchTerm={settingsSearchTerm}
                    allValues={showSearchUi ? getValues() : undefined}
                  >
                    <FormFieldRow>
                      <TextFieldWithHelp
                        labelKey="services.owner"
                        helpKey="services.help.metadataOwner"
                        fullWidth
                        {...register("metadata.owner")}
                      />
                    </FormFieldRow>
                  </SettingsSearchField>
                  <SettingsSearchField
                    labelKeys={["services.layerDescription"]}
                    fields={["metadata.description"]}
                    synonyms={["beskrivning", "description"]}
                    searchTerm={settingsSearchTerm}
                    allValues={showSearchUi ? getValues() : undefined}
                  >
                    <FormFieldRow>
                      <TextFieldWithHelp
                        labelKey="services.layerDescription"
                        helpKey="services.help.metadataDescription"
                        fullWidth
                        multiline
                        rows={3}
                        {...register("metadata.description")}
                      />
                    </FormFieldRow>
                  </SettingsSearchField>
                </FormFieldGrid>
              </FormPanel>
            </SearchablePanel>
          </Box>
          </SettingsSearchTermProvider>
          </Box>

          {activeTab === "layers" && (
            <Box>
              <LayersGrid
                layers={getCapLayers}
                workspaces={getCapWorkspaces}
                layerInfo={getCapLayerInfo}
                serviceId={service.id}
                serviceType={service.type}
                isError={layersError}
                isLoading={layersLoading}
                isSlow={layersSlow}
                onRetry={() => void refetchLayers()}
              />
              <ServiceUsagePanel serviceId={service.id} />
            </Box>
          )}
        </FormContainer>
      </FormActionPanel>
      <DialogWrapper
        fullWidth
        open={isDialogOpen}
        title={t("services.settings.dialog.title")}
        onClose={handleDialogClose}
        actions={
          <>
            <Button variant="text" onClick={handleDialogClose} color="primary">
              {t("common.dialog.closeBtn")}
            </Button>
            <Button onClick={handleSaveUrl} color="primary" variant="contained">
              {t("common.dialog.okBtn")}
            </Button>
          </>
        }
      >
        {count >= 1 && (
          <Trans
            i18nKey="services.affectedLayers"
            values={{ count }}
            components={{ strong: <strong /> }}
          />
        )}
        <TextField
          label="Url"
          value={dialogUrl}
          fullWidth
          variant="outlined"
          onChange={(e) => setDialogUrl(e.target.value)}
          error={!!errors.url}
          margin="normal"
        />
        <FormControl
          sx={{ mt: 2, width: "100%", maxWidth: "150px" }}
          fullWidth
          error={!!errors.type}
        >
          <InputLabel id="type">{t("common.serviceType")}</InputLabel>
          <Select
            label={t("common.serviceType")}
            value={dialogServiceType}
            variant="outlined"
            onChange={(e) => setDialogServiceType(e.target.value)}
          >
            {Object.keys(SERVICE_TYPE).map((type) => (
              <MenuItem key={type} value={type}>
                {type}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
      </DialogWrapper>
      <DialogWrapper
        fullWidth
        open={isDeleteDialogOpen}
        title={t("services.deleteServiceConfirmTitle")}
        onClose={handleCloseDeleteDialog}
        actions={
          <>
            <Button
              variant="text"
              onClick={handleCloseDeleteDialog}
              color="primary"
              disabled={isDeletingService}
            >
              {t("common.cancel")}
            </Button>
            <Button
              disabled={isDeletingService || !isDeleteConfirmNameMatching}
              onClick={() => {
                void handleConfirmDelete();
              }}
              color="error"
              variant="contained"
              startIcon={
                isDeletingService ? (
                  <CircularProgress color="inherit" size={18} />
                ) : (
                  <DeleteOutlineIcon />
                )
              }
            >
              {t("common.delete")}
            </Button>
          </>
        }
      >
        <Typography>
          <Trans
            i18nKey="services.deleteServiceConfirmMessage"
            values={{ name: service?.name ?? "" }}
            components={{ strong: <strong /> }}
          />
        </Typography>
        {count > 0 ? (
          <Alert severity="warning" sx={{ mt: 2 }}>
            <Trans
              i18nKey="services.deleteServiceAffectedLayers"
              values={{ count }}
              components={{ strong: <strong /> }}
            />
          </Alert>
        ) : null}
        <TextField
          fullWidth
          autoComplete="off"
          margin="normal"
          label={t("services.deleteServiceTypeNameLabel")}
          helperText={
            <Trans
              i18nKey="services.deleteServiceTypeNameHelper"
              values={{ name: service?.name ?? "" }}
              components={{ strong: <strong /> }}
            />
          }
          value={deleteConfirmName}
          onChange={(e) => setDeleteConfirmName(e.target.value)}
          disabled={isDeletingService}
        />
      </DialogWrapper>
      <UnsavedChangesGuard when={isDirty} />
    </Page>
  );
}
