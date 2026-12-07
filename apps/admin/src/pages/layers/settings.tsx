import { useState, useRef, useMemo, useEffect, type ReactElement } from "react";
import {
  useParams,
  useSearchParams,
  useNavigate,
  useLocation,
} from "react-router";
import Page from "../../layouts/root/components/page";
import { useTranslation } from "react-i18next";
import { useTheme, Button, Box } from "@mui/material";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlined";
import SettingsIcon from "@mui/icons-material/Settings";
import TuneIcon from "@mui/icons-material/Tune";
import TouchAppIcon from "@mui/icons-material/TouchApp";
import LayersIcon from "@mui/icons-material/Layers";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import EditNoteIcon from "@mui/icons-material/EditNote";
import ManageSearchIcon from "@mui/icons-material/ManageSearch";
import type { GridRowSelectionModel } from "@mui/x-data-grid";
import { normalizeRowSelectionModel } from "./row-selection-model";
import {
  useForm,
  useWatch,
  type FieldErrors,
  type FieldValues,
} from "react-hook-form";
import {
  useLayerById,
  useDeleteLayer,
  LayerUpdateInput,
  useUpdateLayer,
  useServiceByLayerId,
  useCreateAndUpdateRoleOnLayer,
  useGetRoleOnLayerByLayerId,
} from "../../api/layers";
import { SquareSpinnerComponent } from "../../components/progress/square-progress";
import FormActionPanel from "../../components/form-action-panel";
import { useUndoStack } from "../../components/undo/use-undo-stack";
import { useFormHistory } from "../../components/undo/use-form-history";
import { isSavedHere } from "../../api/saved-here";
import { toast, type ToastOptions } from "react-toastify";
import {
  useServices,
  useServiceCapabilities,
  SERVICE_TYPE,
} from "../../api/services";
import AvailableLayersGrid from "./available-layers-grid";
import { useRoles } from "../../api/users";
import { HttpError } from "../../lib/http-error";
import FormContainer from "../../components/form-components/form-container";
import LayerInfoClickModal from "./components/layer-infoclick-modal";
import {
  infoClickLayersFrom,
  infoClickTargetFor,
} from "./feature-info/infoclick-target";
import { wmtsFormIssues } from "./components/wmts-fields";
import {
  getLayerCategoryFromPathname,
  getLayerSettingsVisibility,
  LayerSettingsTab,
  normalizeLayerCategory,
} from "./layer-category";
import {
  buildLayerSettingsFormValues,
  infoClickTemplatePaths,
} from "./layer-settings-form-values";
import { SettingsSearchTermProvider } from "../../components/form-components/settings-search-context";
import { settingsSearchHiddenSx } from "../../components/form-components/settings-search";
import { SettingsSearchBox } from "../../components/form-components/settings-search-box";
import { SettingsPageTabs } from "../../components/settings-page-tabs";
import UnsavedChangesGuard from "../../components/unsaved-changes-guard";
import { availabilityOf, hasValidPeriod } from "../../lib/availability";
import GeneralTab from "./layer-settings/general-tab";
import DisplayTab from "./layer-settings/display-tab";
import MetadataTab from "./layer-settings/metadata-tab";
import InfoClickPanel from "./layer-settings/infoclick-panel";
import SearchDisplayFieldsPanel from "./layer-settings/search-display-fields-panel";
import SearchSettingsPanel from "./layer-settings/search-settings-panel";
import EditingTab from "./layer-settings/editing-tab";
import DeleteLayerDialog from "./layer-settings/delete-layer-dialog";
import { useChosenLayers } from "./layer-settings/use-chosen-layers";
import { useSublayerInfoClickModal } from "./layer-settings/use-sublayer-infoclick-modal";
import {
  editingOptionsToSave,
  layerInputFromForm,
  layerUpdatePayload,
  wmtsFormValue,
} from "./layer-settings/layer-settings-payload";

const ALL_SETTINGS_TABS: {
  key: LayerSettingsTab;
  labelKey: string;
  icon: ReactElement;
}[] = [
  { key: "general", labelKey: "common.settings", icon: <SettingsIcon /> },
  { key: "display", labelKey: "layers.display", icon: <TuneIcon /> },
  {
    key: "metadata",
    labelKey: "layers.metadataTab",
    icon: <InfoOutlinedIcon />,
  },
  { key: "infoclick", labelKey: "common.infoclick", icon: <TouchAppIcon /> },
  {
    key: "editing",
    labelKey: "layers.editing.tab",
    icon: <EditNoteIcon />,
  },
  {
    key: "layers",
    labelKey: "layers.availableLayers",
    icon: <LayersIcon />,
  },
  {
    key: "search",
    labelKey: "common.searchSettings",
    icon: <ManageSearchIcon />,
  },
];

const withTab = (tab: LayerSettingsTab) => (prev: URLSearchParams) => {
  const next = new URLSearchParams(prev);
  next.set("tab", tab);
  return next;
};

/** WFS-T and vector services are read through their WFS capabilities. */
const capabilitiesType = (serviceType: string | undefined) =>
  serviceType === SERVICE_TYPE.WFST || serviceType === SERVICE_TYPE.VECTOR
    ? SERVICE_TYPE.WFS
    : serviceType;

export default function LayerSettings() {
  const { t } = useTranslation();
  const { layerId } = useParams<{ layerId: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const fromService = searchParams.get("fromService");
  const { data: layer, isLoading, isError } = useLayerById(layerId ?? "");
  const { mutateAsync: updateLayer, status: updateStatus } = useUpdateLayer();
  const { mutateAsync: createRoleOnLayer } = useCreateAndUpdateRoleOnLayer();
  const {
    mutateAsync: removeLayer,
    isPending: isDeletingLayer,
    isSuccess: isLayerDeleted,
  } = useDeleteLayer(layer?.serviceId ?? fromService ?? "");
  const { palette } = useTheme();
  const { data: services } = useServices();
  const { data: roles } = useRoles();
  const { data: roleOnLayer } = useGetRoleOnLayerByLayerId(layerId ?? "");

  const formRef = useRef<HTMLFormElement | null>(null);
  const { data: service, isLoading: serviceLoading } = useServiceByLayerId(
    layer?.id ?? "",
    !!layer?.id,
  );

  const toastOptions: ToastOptions = {
    position: "bottom-left",
    theme: palette.mode,
    hideProgressBar: true,
  };

  // A layer created from its service exists from the start, so Avbryt takes it
  // back for as long as it has never been saved.
  const handleCancelNewLayer =
    fromService && layer && !layer.lastSavedDate
      ? async () => {
          await removeLayer(layer.id);
          void navigate(`/services/${fromService}?tab=layers`);
        }
      : undefined;

  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const handleDeleteClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    if (isDeletingLayer) return;
    event.preventDefault();
    event.stopPropagation();
    setIsDeleteDialogOpen(true);
  };

  const handleCloseDeleteDialog = () => {
    if (isDeletingLayer) return;
    setIsDeleteDialogOpen(false);
  };

  const getLayersListPath = () => {
    const category = getLayerCategoryFromPathname(location.pathname);
    if (category === "search") return "/search-layers";
    if (category === "editing") return "/editing-layers";
    return "/display-layers";
  };

  const handleConfirmDelete = async () => {
    if (!layer?.id || !layer.name) return;
    try {
      await removeLayer(layer.id);
      toast.success(
        t("layers.deleteLayerSuccess", { name: layer.name }),
        toastOptions,
      );
      handleCloseDeleteDialog();
      if (fromService) {
        void navigate(`/services/${fromService}?tab=layers`);
      } else {
        void navigate(getLayersListPath());
      }
    } catch (error) {
      console.error("Failed to delete layer:", error);
      toast.error(
        t("layers.deleteLayerFailed", { name: layer.name }),
        toastOptions,
      );
    }
  };
  const tabFromUrl = searchParams.get("tab") as LayerSettingsTab | null;

  const layerCategory = useMemo(
    () =>
      getLayerCategoryFromPathname(location.pathname) ??
      normalizeLayerCategory(layer?.layerKind),
    [location.pathname, layer?.layerKind],
  );

  const settingsVisibility = useMemo(
    () => getLayerSettingsVisibility(layerCategory),
    [layerCategory],
  );

  const visibleTabs = useMemo(
    () =>
      ALL_SETTINGS_TABS.filter((tab) =>
        settingsVisibility.tabs.includes(tab.key),
      ),
    [settingsVisibility.tabs],
  );

  const activeTab =
    tabFromUrl && settingsVisibility.tabs.includes(tabFromUrl)
      ? tabFromUrl
      : settingsVisibility.tabs[0];
  const setActiveTab = (tab: LayerSettingsTab) => {
    setSearchParams(withTab(tab), { replace: true });
  };

  useEffect(() => {
    if (tabFromUrl && !settingsVisibility.tabs.includes(tabFromUrl)) {
      setSearchParams(withTab(settingsVisibility.tabs[0]), { replace: true });
    }
  }, [tabFromUrl, settingsVisibility.tabs, setSearchParams]);
  const showSettingsSearchUi = activeTab === "search";
  const searchResultsRef = useRef<HTMLDivElement>(null);
  // The search covers the tabs the layer has, and no others.
  const showsTab = (tab: LayerSettingsTab) =>
    activeTab === tab ||
    (showSettingsSearchUi && settingsVisibility.tabs.includes(tab));
  // Filtering happens in the DOM (see SettingsSearchBox), so the form never
  // re-renders as the user types.
  const settingsSearchTerm = "";
  const {
    layers: getCapLayers,
    styles: getCapStyles,
    layerInfo: getCapLayerInfo,
    isError: capabilitiesError,
    isLoading: capabilitiesLoading,
    isSlow: capabilitiesSlow,
    refetch: refetchCapabilities,
  } = useServiceCapabilities({
    baseUrl: service?.url ?? "",
    type: capabilitiesType(service?.type),
  });

  const styles = layer?.selectedLayers.flatMap(
    (key) => getCapStyles[key] || [],
  );
  const handleExternalSubmit = () => {
    if (formRef.current) {
      formRef.current.requestSubmit();
    }
  };

  const layerFormBaseline = useMemo(
    () =>
      layer ? buildLayerSettingsFormValues(layer, roleOnLayer?.roleId) : null,
    [layer, roleOnLayer?.roleId],
  );

  const savedInfoboxDefinition = layer?.infoClickSettings?.definition ?? "";
  const savedSublayersInfo = useMemo(
    () =>
      layer
        ? infoClickLayersFrom(
            layer.infoClickSettings,
            layer.options,
            layer.selectedLayers ?? [],
          )
        : {},
    [layer],
  );
  const infoClickTarget = infoClickTargetFor(service?.type, layerCategory);
  const isSearchLayer = layerCategory === "search";
  const isVectorLayer = service?.type === SERVICE_TYPE.VECTOR;
  const isWmtsLayer =
    service?.type === SERVICE_TYPE.WMTS && layerCategory === "display";
  const showWmsDisplayOptions =
    settingsVisibility.showDisplayRequestOptions && !isVectorLayer && !isWmtsLayer;

  // The fields and the chosen layers share one undo stack. Undo puts a step
  // back on the tab where it was made.
  const history = useUndoStack({
    itemKey: layer ? `${layer.id}:${roleOnLayer?.roleId ?? ""}` : undefined,
    place: activeTab,
    onReveal: (tab) => setActiveTab(tab as LayerSettingsTab),
    disabled: updateStatus === "pending",
  });

  const form = useForm<FieldValues>({
    mode: "onChange",
    reValidateMode: "onChange",
    // A save puts the saved layer in the cache, so this also resets the
    // form to what was saved.
    values: layerFormBaseline ?? undefined,
  });
  const {
    register,
    handleSubmit,
    control,
    setValue,
    getValues,
    formState: { errors, isDirty },
  } = form;
  useFormHistory(form, history, {
    savedAt: layer?.lastSavedDate,
    savedHere: (at) => isSavedHere(`layer:${layer?.id}`, at),
    outside: infoClickTemplatePaths,
  });

  const search = {
    searchTerm: settingsSearchTerm,
    allValues: showSettingsSearchUi ? getValues() : undefined,
  };

  const editingToSave = (data: FieldValues) =>
    settingsVisibility.showEditingSettingsPanel
      ? editingOptionsToSave(data.options)
      : undefined;

  const watchRoleIdInput = useWatch({ control, name: "roleId" }) as
    | string
    | undefined;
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

  // Editing and search use one feature type. A WMTS layer and a vector
  // display layer do too; other display services can combine layers.
  const singleLayerChoice =
    layerCategory === "editing" ||
    isSearchLayer ||
    isWmtsLayer ||
    (layerCategory === "display" && isVectorLayer);

  const chosen = useChosenLayers({
    history,
    capLayers: getCapLayers,
    savedLayers: layer?.selectedLayers,
    singleChoice: singleLayerChoice,
  });
  const { selectedRowObjects } = chosen;

  const changeChosenLayers = (model: GridRowSelectionModel) => {
    chosen.changeChosenLayers(model);
    if (!isWmtsLayer) return;
    // A WMTS layer shows the layer chosen here, so it follows in the same step.
    const picked = [...(normalizeRowSelectionModel(model)?.ids ?? [])]
      .map((id) => getCapLayers[Number(id)] ?? "")
      .find((name) => name.length > 0);
    if (!picked || String(getValues("options.wmts.layer") ?? "") === picked) {
      return;
    }
    setValue("options.wmts.layer", picked, {
      shouldDirty: picked !== (layer?.selectedLayers?.[0] ?? ""),
    });
  };

  const infoClickModal = useSublayerInfoClickModal({
    getValues,
    setValue,
    savedSublayersInfo,
  });

  const handleUpdateLayer = async (
    layerData: LayerUpdateInput,
    editing: Record<string, unknown> | undefined,
  ) => {
    if (!availabilityPeriodValid) return;
    try {
      const payload = layerUpdatePayload(layerData, {
        layerCategory,
        savedOptions: layer?.options,
        editing,
      });

      await updateLayer({
        layerId: layer?.id ?? "",
        data: payload,
      });
      toast.success(
        t("layers.updateLayerSuccess", { name: layerData.name }),
        toastOptions,
      );

      if (watchRoleIdInput) {
        await createRoleOnLayer({
          layerId: layer?.id ?? "",
          roleId: watchRoleIdInput,
        });
      }
    } catch (error) {
      console.error("Failed to update layer:", error);
      toast.error(
        t("layers.updateLayerFailed", { name: layer?.name }),
        toastOptions,
      );
    }
  };

  const submitLayer = (data: FieldValues) => {
    const wmtsIssues = isWmtsLayer ? wmtsFormIssues(wmtsFormValue(data)) : [];
    if (wmtsIssues.includes("highDpiVariants")) {
      toast.warning(t("layers.wmts.highDpiIncomplete"), toastOptions);
    }
    const missingWmtsFields = wmtsIssues.filter(
      (issue) => issue !== "highDpiVariants",
    );
    if (missingWmtsFields.length > 0) {
      toast.warning(
        t("layers.wmts.incomplete", {
          fields: missingWmtsFields
            .map((issue) => t(`layers.wmts.${issue}`))
            .join(", "),
        }),
        toastOptions,
      );
    }
    if (wmtsIssues.length > 0) return;

    if (!isWmtsLayer && selectedRowObjects?.length === 0) {
      toast.warning(t("layers.noLayersSelected"), toastOptions);
      return;
    }

    const editing = editingToSave(data);
    void handleUpdateLayer(
      layerInputFromForm(data, {
        layerCategory,
        isWmtsLayer,
        isVectorLayer,
        isWmsLayer:
          service?.type === SERVICE_TYPE.WMS && layerCategory === "display",
        infoClickTarget,
        savedSublayersInfo,
        chosenLayers: selectedRowObjects,
        savedLayers: layer?.selectedLayers,
        editing,
      }),
      editing,
    );
  };

  const handleInvalid = (invalid: FieldErrors<FieldValues>) => {
    const invalidOptions = invalid.options as
      | Record<string, unknown>
      | undefined;
    if (invalid.infoClickSettings || invalidOptions?.layers) {
      setActiveTab("infoclick");
      toast.error(t("layers.featureInfo.saveBlocked"), toastOptions);
    }
  };

  if (isLoading) {
    return <SquareSpinnerComponent />;
  }
  if (!layer) {
    throw new HttpError(404, "Layer not found");
  }
  if (isError) return <div>Error fetching layer details.</div>;

  return (
    <Page
      title={
        layer?.name
          ? `${t("common.settings")} - ${layer.name}`
          : t("common.settings")
      }
    >
      <FormActionPanel
        updateStatus={updateStatus}
        onUpdate={handleExternalSubmit}
        onCancel={handleCancelNewLayer}
        cancelTo={
          fromService
            ? `/services/${fromService}?tab=layers`
            : getLayersListPath()
        }
        saveButtonText="Spara"
        backLink={
          service
            ? {
                label: t("services.goToService"),
                href: `/services/${service.id}?tab=layers`,
              }
            : undefined
        }
        createdBy={layer?.createdBy}
        createdDate={layer?.createdDate}
        lastSavedBy={layer?.lastSavedBy}
        lastSavedDate={layer?.lastSavedDate}
        isDirty={(isDirty || chosen.isDirty) && availabilityPeriodValid}
        history={history}
        warning={
          <Box sx={{ mt: 1 }}>
            <Button
              variant="outlined"
              color="error"
              startIcon={<DeleteOutlineIcon />}
              onClick={handleDeleteClick}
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
          tabs={visibleTabs}
        />
        <FormContainer
          onSubmit={(e) => {
            e.preventDefault();
            void handleSubmit(submitLayer, handleInvalid)(e);
          }}
          formRef={formRef}
          noValidate={false}
        >
          <SettingsSearchBox
            active={showSettingsSearchUi}
            resultsRef={searchResultsRef}
          />
          <Box
            ref={searchResultsRef}
            sx={showSettingsSearchUi ? settingsSearchHiddenSx : undefined}
          >
            <SettingsSearchTermProvider term={showSettingsSearchUi ? "" : null}>
              <Box sx={{ display: showsTab("general") ? "block" : "none" }}>
                <GeneralTab
                  control={control}
                  register={register}
                  errors={errors}
                  search={search}
                  layerId={layerId}
                  isSearchLayer={isSearchLayer}
                  service={service}
                  services={services}
                  roles={roles}
                />
              </Box>

              <Box sx={{ display: showsTab("display") ? "block" : "none" }}>
                <DisplayTab
                  control={control}
                  register={register}
                  setValue={setValue}
                  getValues={getValues}
                  errors={errors}
                  search={search}
                  layer={layer}
                  serviceUrl={service?.url ?? ""}
                  styles={styles}
                  isWmtsLayer={isWmtsLayer}
                  isVectorLayer={isVectorLayer}
                  isWmsLayer={
                    service?.type === SERVICE_TYPE.WMS &&
                    layerCategory === "display"
                  }
                  showWmsDisplayOptions={showWmsDisplayOptions}
                  legendLayerName={
                    chosen.typeNames.length === 1 ? chosen.typeNames[0] : ""
                  }
                  showDisplayRequestOptions={
                    settingsVisibility.showDisplayRequestOptions
                  }
                  undo={history}
                />
              </Box>

              <Box sx={{ display: showsTab("metadata") ? "block" : "none" }}>
                <MetadataTab
                  control={control}
                  register={register}
                  search={search}
                />
              </Box>

              <Box sx={{ display: showsTab("infoclick") ? "block" : "none" }}>
                {settingsVisibility.showInfoClickSettingsPanel && (
                  <InfoClickPanel
                    control={control}
                    register={register}
                    search={search}
                    target={infoClickTarget}
                    service={service}
                    serviceLoading={serviceLoading}
                    layerName={layer?.name ?? ""}
                    isSearchLayer={isSearchLayer}
                    isVectorLayer={isVectorLayer}
                    typeNames={chosen.typeNames}
                    serverNotQueryable={chosen.typeNames.filter(
                      (name) => getCapLayerInfo[name]?.queryable === false,
                    )}
                    savedSublayersInfo={savedSublayersInfo}
                    savedInfoboxDefinition={savedInfoboxDefinition}
                    onOpenSublayerSettings={infoClickModal.openFor}
                  />
                )}
                {settingsVisibility.showDisplayFieldsPanel && (
                  <SearchDisplayFieldsPanel register={register} search={search} />
                )}
                {settingsVisibility.showSearchSettingsPanel && (
                  <SearchSettingsPanel
                    control={control}
                    register={register}
                    search={search}
                    serviceUrl={service?.url ?? ""}
                    typeNames={chosen.typeNames}
                  />
                )}
              </Box>

              <Box sx={{ display: showsTab("editing") ? "block" : "none" }}>
                <EditingTab
                  control={control}
                  setValue={setValue}
                  search={search}
                  showSettings={settingsVisibility.showEditingSettingsPanel}
                  layer={layer}
                  service={service}
                />
              </Box>
            </SettingsSearchTermProvider>
          </Box>

          {activeTab === "layers" && layer && (
            <Box>
              <AvailableLayersGrid
                isLoading={serviceLoading || capabilitiesLoading}
                isError={capabilitiesError}
                isSlow={capabilitiesSlow}
                onRetry={() => void refetchCapabilities()}
                getCapLayers={getCapLayers}
                selectedLayers={layer?.selectedLayers ?? []}
                filteredLayers={chosen.filteredLayers}
                setSelectGridId={chosen.setSelectGridId}
                onSelectionChange={changeChosenLayers}
                selectGridId={chosen.selectGridId}
                selectedRowObjects={selectedRowObjects}
                singleSelection={singleLayerChoice}
              />
            </Box>
          )}
        </FormContainer>
      </FormActionPanel>
      <LayerInfoClickModal
        open={infoClickModal.open}
        layerName={infoClickModal.layerName}
        onClose={infoClickModal.close}
        onSave={infoClickModal.apply}
        initialValues={infoClickModal.initialValues}
        singleSublayer={chosen.typeNames.length === 1}
        layerLegendUrl={infoClickModal.layerLegendUrl}
        serviceUrl={service?.url ?? ""}
        availableStyles={
          infoClickModal.layerName && getCapStyles[infoClickModal.layerName]
            ? getCapStyles[infoClickModal.layerName]
            : []
        }
      />
      <DeleteLayerDialog
        open={isDeleteDialogOpen}
        layerName={layer?.name ?? ""}
        isDeleting={isDeletingLayer}
        onClose={handleCloseDeleteDialog}
        onConfirm={() => {
          void handleConfirmDelete();
        }}
      />
      <UnsavedChangesGuard
        when={
          !isDeletingLayer &&
          !isLayerDeleted &&
          (isDirty || chosen.isDirty)
        }
      />
    </Page>
  );
}
