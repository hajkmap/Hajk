import { useState, useRef, useMemo, useEffect, type ReactElement } from "react";
import {
  useParams,
  useSearchParams,
  useNavigate,
  useLocation,
} from "react-router";
import Page from "../../layouts/root/components/page";
import { useTranslation } from "react-i18next";
import {
  TextField,
  useTheme,
  MenuItem,
  FormGroup,
  FormControlLabel,
  Checkbox,
  Button,
  IconButton,
  Box,
  Typography,
  Alert,
  CircularProgress,
} from "@mui/material";
import DeleteIcon from "@mui/icons-material/Delete";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlined";
import AddIcon from "@mui/icons-material/Add";
import SettingsIcon from "@mui/icons-material/Settings";
import TuneIcon from "@mui/icons-material/Tune";
import TouchAppIcon from "@mui/icons-material/TouchApp";
import LayersIcon from "@mui/icons-material/Layers";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import EditNoteIcon from "@mui/icons-material/EditNote";
import ManageSearchIcon from "@mui/icons-material/ManageSearch";
import { GridRowId } from "@mui/x-data-grid";
import type { GridRowSelectionModel } from "@mui/x-data-grid";
import {
  includeSelectionModel,
  isGridRowSelected,
  normalizeRowSelectionModel,
} from "./row-selection-model";
import { Controller, FieldValues, useForm, useWatch } from "react-hook-form";
import UsedInMapsGrid from "./used-in-maps-grid";
import {
  useLayerById,
  useDeleteLayer,
  LayerUpdateInput,
  useUpdateLayer,
  infoClickFormat,
  sortType,
  searchOutputFormat,
  useServiceByLayerId,
  useCreateAndUpdateRoleOnLayer,
  useGetRoleOnLayerByLayerId,
} from "../../api/layers";
import { SquareSpinnerComponent } from "../../components/progress/square-progress";
import FormActionPanel from "../../components/form-action-panel";
import { useUndoStack } from "../../components/undo/use-undo-stack";
import { useUndoSource } from "../../components/undo/use-undo-source";
import { useFormHistory } from "../../components/undo/use-form-history";
import { isSavedHere } from "../../api/saved-here";
import { toast } from "react-toastify";
import {
  useServices,
  useServiceCapabilities,
  SERVICE_TYPE,
} from "../../api/services";
import AvailableLayersGrid from "./available-layers-grid";
import { useRoles } from "../../api/users";
import { HttpError } from "../../lib/http-error";
import FormContainer from "../../components/form-components/form-container";
import FormPanel from "../../components/form-components/form-panel";
import FormAccordion from "../../components/form-components/form-accordion";
import LayerInfoClickModal, {
  type LayerInfoClickModalValues,
} from "./components/layer-infoclick-modal";
import AttributeMultiSelect from "./feature-info/attribute-multi-select";
import FeatureInfoDesigner from "./feature-info/feature-info-designer";
import {
  hasBlockingIssues,
  validateTemplate,
} from "./feature-info/template-validation";
import {
  infoClickLayersFrom,
  infoClickTargetFor,
  toInfoClickLayers,
  type SublayerInfo,
  type SublayersInfo,
} from "./feature-info/infoclick-target";
import SublayerInfoClickSettings from "./feature-info/sublayer-infoclick-settings";
import VectorLayerSettings from "./components/vector-layer-settings";
import { vectorOptionsFromForm } from "./components/vector-options";
import WmtsLayerSettings from "./components/wmts-layer-settings";
import FileUrlField from "./components/file-url-field";
import {
  wmtsFormIssues,
  wmtsStoredFromForm,
} from "./components/wmts-fields";
import EditingLayerSettings from "./components/editing-layer-settings";
import { editingOptionsFrom } from "./types/editing-layer";
import DialogWrapper from "../../components/flexible-dialog";
import type { EditableFieldConfig } from "./types/editing-layer";
import { buildLayerUpdatePayload } from "../../api/layers/build-layer-payload";
import {
  getLayerCategoryFromPathname,
  getLayerSettingsVisibility,
  LayerSettingsTab,
  normalizeLayerCategory,
} from "./layer-category";
import {
  buildLayerSettingsFormValues,
  infoClickTemplatePaths,
  resolveGeometryFieldFromPayload,
} from "./layer-settings-form-values";
import {
  FieldLabelAbove,
  SelectWithHelp,
  TextFieldWithHelp,
} from "../../components/form-components/field-label-with-help";
import FormFieldGrid, { FormFieldRow } from "../../components/form-components/form-field-grid";
import SearchablePanel from "../../components/form-components/searchable-panel";
import { SettingsSearchField } from "../../components/form-components/searchable-field";
import { SettingsSearchTermProvider } from "../../components/form-components/settings-search-context";
import { settingsSearchHiddenSx } from "../../components/form-components/settings-search";
import { SettingsSearchBox } from "../../components/form-components/settings-search-box";
import { useSettingsSearchLabels } from "../../hooks/use-settings-search-labels";
import { useLayerFieldLabels } from "./use-layer-field-labels";
import { SettingsPageTabs } from "../../components/settings-page-tabs";
import UnsavedChangesGuard from "../../components/unsaved-changes-guard";
import AvailabilityStatus from "../../components/availability/availability-status";
import VisibleForGroupsField from "../../components/availability/visible-for-groups-field";
import {
  availabilityOf,
  fromDateTimeLocal,
  hasValidPeriod,
} from "../../lib/availability";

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

const CHOSEN_LAYERS = "chosenLayers";

const withTab = (tab: LayerSettingsTab) => (prev: URLSearchParams) => {
  const next = new URLSearchParams(prev);
  next.set("tab", tab);
  return next;
};

export default function LayerSettings() {
  const { t } = useTranslation();
  const settingsSearchLabels = useSettingsSearchLabels();
  const { fieldLabel } = useLayerFieldLabels();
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
  const [deleteConfirmName, setDeleteConfirmName] = useState("");
  const handleDeleteClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    if (isDeletingLayer) return;
    event.preventDefault();
    event.stopPropagation();
    setDeleteConfirmName("");
    setIsDeleteDialogOpen(true);
  };

  const handleCloseDeleteDialog = () => {
    if (isDeletingLayer) return;
    setIsDeleteDialogOpen(false);
    setDeleteConfirmName("");
  };

  const isDeleteConfirmNameMatching =
    Boolean(layer?.name) && deleteConfirmName === layer?.name;

  const getLayersListPath = () => {
    const category = getLayerCategoryFromPathname(location.pathname);
    if (category === "search") return "/search-layers";
    if (category === "editing") return "/editing-layers";
    return "/display-layers";
  };

  const handleConfirmDelete = async () => {
    if (!layer?.id || !layer.name || !isDeleteConfirmNameMatching) return;
    try {
      await removeLayer(layer.id);
      toast.success(t("layers.deleteLayerSuccess", { name: layer.name }), {
        position: "bottom-left",
        theme: palette.mode,
        hideProgressBar: true,
      });
      handleCloseDeleteDialog();
      if (fromService) {
        void navigate(`/services/${fromService}?tab=layers`);
      } else {
        void navigate(getLayersListPath());
      }
    } catch (error) {
      console.error("Failed to delete layer:", error);
      toast.error(t("layers.deleteLayerFailed", { name: layer.name }), {
        position: "bottom-left",
        theme: palette.mode,
        hideProgressBar: true,
      });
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
  const showGeneralTab = showsTab("general");
  const showDisplayTab = showsTab("display");
  const showMetadataTab = showsTab("metadata");
  const showInfoclickTab = showsTab("infoclick");
  const showEditingTab = showsTab("editing");
  // Filtering happens in the DOM (see SettingsSearchBox), so the form never
  // re-renders as the user types.
  const settingsSearchTerm = "";
  const [searchTerm, setSearchTerm] = useState("");
  const [selectGridId, setSelectGridId] = useState<GridRowSelectionModel>();
  const [useCustomDpiList, setUseCustomDpiList] = useState<boolean>(false);
  const [customDpiList, setCustomDpiList] = useState<
    { pxRatio: number; dpi: number }[]
  >([
    { pxRatio: 0, dpi: 90 },
    { pxRatio: 2, dpi: 180 },
  ]);
  const {
    layers: getCapLayers,
    styles: getCapStyles,
    isError: capabilitiesError,
    isLoading: capabilitiesLoading,
    isSlow: capabilitiesSlow,
    refetch: refetchCapabilities,
  } = useServiceCapabilities({
    baseUrl: service?.url ?? "",
    type:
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
                : service?.type,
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

  // The editing tab shows what the form holds.
  const watchedOptions = useWatch({ control, name: "options" }) as
    | Record<string, unknown>
    | undefined;
  const editingOptions = useMemo(
    () => editingOptionsFrom(watchedOptions),
    [watchedOptions],
  );
  const editingEditableFields = useMemo(
    () =>
      Array.isArray(watchedOptions?.editableFields)
        ? (watchedOptions.editableFields as EditableFieldConfig[])
        : [],
    [watchedOptions],
  );
  const editingNonEditableFields = useMemo(
    () =>
      Array.isArray(watchedOptions?.nonEditableFields)
        ? (watchedOptions.nonEditableFields as EditableFieldConfig[])
        : [],
    [watchedOptions],
  );

  const watchRoleIdInput = useWatch({ control, name: "roleId" }) as
    | string
    | undefined;
  const watchGeometryField = useWatch({
    control,
    name: "searchSettings.geometryField",
  }) as string | undefined;
  const watchSingleTile = useWatch({ control, name: "singleTile" }) as
    | boolean
    | undefined;
  const watchPrimaryDisplayFields = useWatch({
    control,
    name: "searchSettings.primaryDisplayFields",
  }) as string | undefined;
  const watchVectorDisplayFields = useWatch({
    control,
    name: "infoClickSettings.displayFields",
  }) as string | undefined;
  const infoClickActive = useWatch({
    control,
    name: "infoClickActive",
  }) as boolean | undefined;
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

  const normalizedSelection = useMemo(
    () => normalizeRowSelectionModel(selectGridId),
    [selectGridId],
  );

  const filteredLayers = useMemo(() => {
    if (!getCapLayers) return [];

    const searchAndSelectedFilteredLayers = getCapLayers
      .map((layer, index) => {
        const isSelected = isGridRowSelected(index, normalizedSelection);
        return {
          id: index,
          layer,
          infoClick: "",
          publications: "",
          selected: isSelected,
        };
      })
      .filter(
        (layer) =>
          layer?.selected || // Disable lint here since ?? is messing with the data-grid search logic
          layer.layer.toLowerCase().includes(searchTerm.toLowerCase()),
      )
      .sort((a, b) => {
        const aMatches = a.layer
          .toLowerCase()
          .includes(searchTerm.toLowerCase());
        const bMatches = b.layer
          .toLowerCase()
          .includes(searchTerm.toLowerCase());

        if (aMatches && !bMatches) return -1;
        if (!aMatches && bMatches) return 1;
        return 0;
      });
    return searchAndSelectedFilteredLayers;
  }, [getCapLayers, searchTerm, normalizedSelection]);

  const selectedRowsData = useMemo(() => {
    if (!normalizedSelection) return undefined;

    const selectedIds: GridRowId[] =
      normalizedSelection.type === "include"
        ? Array.from(normalizedSelection.ids)
        : filteredLayers
            .map((row) => row.id)
            .filter((id) => !normalizedSelection.ids.has(id));

    return selectedIds.map((id) => filteredLayers.find((row) => row.id === id));
  }, [normalizedSelection, filteredLayers]);

  const selectedRowObjects = useMemo(
    () => selectedRowsData?.map((row) => row?.layer ?? ""),
    [selectedRowsData],
  );

  // Editing and search use one feature type. A WMTS layer and a vector
  // display layer do too; other display services can combine layers.
  const singleLayerChoice =
    layerCategory === "editing" ||
    isSearchLayer ||
    isWmtsLayer ||
    (layerCategory === "display" && isVectorLayer);

  // The saved choice as rows of the grid: what shows until one is made here.
  const savedSelection = useMemo(
    () =>
      includeSelectionModel(
        (getCapLayers ?? [])
          .flatMap((name, index) =>
            (layer?.selectedLayers ?? []).includes(name) ? [index] : [],
          )
          .slice(0, singleLayerChoice ? 1 : undefined),
      ),
    [getCapLayers, layer?.selectedLayers, singleLayerChoice],
  );
  // A newly saved choice takes the place of the one made here.
  const savedLayersKey = (layer?.selectedLayers ?? []).join("\n");
  const [shownLayersKey, setShownLayersKey] = useState(savedLayersKey);
  if (savedLayersKey !== shownLayersKey) {
    setShownLayersKey(savedLayersKey);
    setSelectGridId(undefined);
  }

  // The chosen layers in the undo stack: whole, also before they are touched.
  useUndoSource<GridRowSelectionModel>(history, CHOSEN_LAYERS, {
    capture: () => selectGridId ?? savedSelection,
    apply: setSelectGridId,
  });

  /** A choice made in the grid, as a step to undo. */
  const changeChosenLayers = (model: GridRowSelectionModel) => {
    history.record(CHOSEN_LAYERS, selectGridId ?? savedSelection);
    setSelectGridId(model);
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

  const infoboxTypeNames = useMemo(() => {
    const selected = (selectedRowObjects ?? []).filter(Boolean);
    return selected.length > 0 ? selected : (layer?.selectedLayers ?? []);
  }, [selectedRowObjects, layer?.selectedLayers]);

  const selectedLayersDirty = useMemo(() => {
    if (selectGridId === undefined) return false;
    const saved = [...(layer?.selectedLayers ?? [])].sort();
    const current = [...(selectedRowObjects ?? [])].filter(Boolean).sort();
    if (saved.length !== current.length) return true;
    return saved.some((value, index) => value !== current[index]);
  }, [layer?.selectedLayers, selectedRowObjects, selectGridId]);

  const [openInfoClickModal, setOpenInfoClickModal] = useState(false);
  const [selectedInfoClickLayer, setSelectedInfoClickLayer] =
    useState<string>("");

  const handleLayerClick = (layerName: string) => {
    setSelectedInfoClickLayer(layerName);
    setOpenInfoClickModal(true);
  };

  const handleCloseModal = () => {
    setOpenInfoClickModal(false);
    setSelectedInfoClickLayer("");
  };

  const handleApplyLayerInfoClick = ({
    legendUrl,
    hasLabelStyle = false,
    ...data
  }: LayerInfoClickModalValues) => {
    if (!selectedInfoClickLayer) return;
    // Keep the template and infoclick switch already in the form. The layer is
    // saved later, from the main Save button, which compares with the baseline.
    const current =
      (getValues("infoClickSettings.options") as SublayersInfo | undefined) ??
      savedSublayersInfo;
    const baseline = savedSublayersInfo[selectedInfoClickLayer];
    const row: Record<string, unknown> = {
      ...(current[selectedInfoClickLayer] ??
        baseline ?? { definition: "", queryable: false }),
    };
    const fields: Record<string, string | undefined> = {
      ...data,
      legend: legendUrl,
    };
    for (const [key, value] of Object.entries(fields)) {
      const text = value ?? "";
      // Keep an empty string when the saved row has the key, so clearing a
      // field differs from the baseline and an untouched empty field does not.
      if (text !== "" || (baseline !== undefined && key in baseline)) {
        row[key] = text;
      } else {
        delete row[key];
      }
    }
    // The map shows the label button for this sublayer only when this is true.
    if (
      hasLabelStyle ||
      (baseline !== undefined && "hasLabelStyle" in baseline)
    ) {
      row.hasLabelStyle = hasLabelStyle;
    } else {
      delete row.hasLabelStyle;
    }
    setValue(
      "infoClickSettings.options",
      { ...current, [selectedInfoClickLayer]: row as SublayerInfo },
      { shouldDirty: true, shouldValidate: true },
    );
  };

  const handleUpdateDpiList = (
    index: number,
    key: "pxRatio" | "dpi",
    value: string,
  ) => {
    if (value.includes(".") || value.includes(",")) {
      return; // Don't allow decimals
    }
    const numValue = parseInt(value, 10) || 0;
    const newList = [...customDpiList];
    newList[index] = { ...newList[index], [key]: numValue };
    setCustomDpiList(newList);
  };

  const handleRemoveDpiListRow = (index: number) => {
    if (customDpiList.length <= 1) {
      return; // Keep at least one row
    }
    const newList = [...customDpiList];
    newList.splice(index, 1);
    setCustomDpiList(newList);
  };

  const handleAddDpiListRow = () => {
    setCustomDpiList([...customDpiList, { pxRatio: 0, dpi: 90 }]);
  };

  const handleUpdateLayer = async (layerData: LayerUpdateInput) => {
    if (!availabilityPeriodValid) return;
    try {
      // Infoclick now lives on infoClickSettings, so drop the old options copies.
      const existingOptions =
        layer?.options &&
        typeof layer.options === "object" &&
        !Array.isArray(layer.options)
          ? layer.options
          : ({} as Record<string, unknown>);
      const newOptions =
        layerData.options &&
        typeof layerData.options === "object" &&
        !Array.isArray(layerData.options)
          ? layerData.options
          : ({} as Record<string, unknown>);

      const updatedOptions: Record<string, unknown> = {
        ...existingOptions,
        ...newOptions,
        // Override with new values if provided
        keyword: newOptions.keyword ?? existingOptions.keyword,
        category: newOptions.category ?? existingOptions.category,
        geoWebCache: newOptions.geoWebCache ?? existingOptions.geoWebCache,
        showAttributeTableButton:
          newOptions.showAttributeTableButton ??
          existingOptions.showAttributeTableButton,
        layerDisplayDescription:
          newOptions.layerDisplayDescription ??
          existingOptions.layerDisplayDescription,
        ...(settingsVisibility.showEditingSettingsPanel && {
          ...editingOptions,
          editableFields: editingEditableFields,
          nonEditableFields: editingNonEditableFields,
        }),
      };
      delete updatedOptions.layersInfo;
      delete updatedOptions.displayFields;
      delete updatedOptions.secondaryLabelFields;
      delete updatedOptions.shortDisplayFields;
      if (layerCategory === "search") {
        for (const key of Object.keys(updatedOptions)) {
          if (
            key !== "visible" &&
            key !== "visibleFrom" &&
            key !== "visibleUntil"
          ) {
            delete updatedOptions[key];
          }
        }
      }

      const geometryField = resolveGeometryFieldFromPayload(
        layerData as Record<string, unknown>,
      );

      const payload = buildLayerUpdatePayload(layerCategory, {
        name: layerData.name,
        serviceId: layerData.serviceId,
        selectedLayers: layerData.selectedLayers,
        internalName: layerData.internalName,
        description: layerData.description,
        visibleForGroups: layerData.visibleForGroups,
        geometryField,
        hidpi: layerData.hidpi,
        tiled: layerData.tiled,
        singleTile: layerData.singleTile,
        customRatio: layerData.customRatio,
        timeSliderVisible: layerData.timeSliderVisible,
        timeSliderStart: layerData.timeSliderStart,
        timeSliderEnd: layerData.timeSliderEnd,
        hideExpandArrow: layerData.hideExpandArrow,
        zIndex: layerData.zIndex,
        style: layerData.style,
        opacity: layerData.opacity,
        minMaxZoomAlertOnToggleOnly: layerData.minMaxZoomAlertOnToggleOnly,
        minZoom: layerData.minZoom,
        maxZoom: layerData.maxZoom,
        infoClickActive: layerData?.infoClickActive,
        showMetadata: layerData?.showMetadata,
        legendUrl: layerData?.legendUrl,
        legendIconUrl: layerData?.legendIconUrl,
        legendOptions: layerData?.legendOptions,
        options: updatedOptions,
        metadata: {
          title: layerData?.metadata?.title,
          description: layerData?.metadata?.description,
          owner: layerData?.metadata?.owner,
          url: layerData?.metadata?.url,
          urlTitle: layerData?.metadata?.urlTitle,
          attribution: layerData?.metadata?.attribution,
        },
        searchSettings: {
          searchFields: layerData?.searchSettings?.searchFields,
          outputFormat: layerData?.searchSettings?.outputFormat,
          geometryField,
          aliasDict:
            layerData?.searchSettings?.aliasDict ?? layerData?.aliasDict,
        },
        infoClickSettings: {
          sortDescending: layerData?.infoClickSettings?.sortDescending,
          definition: layerData?.infoClickSettings?.definition,
          icon: layerData?.infoClickSettings?.icon,
          sortProperty: layerData?.infoClickSettings?.sortProperty,
          format: layerData?.infoClickSettings?.format,
          sortMethod: layerData?.infoClickSettings?.sortMethod,
          active: layerData?.infoClickSettings?.active,
          displayFields: layerData?.infoClickSettings?.displayFields,
          secondaryLabelFields:
            layerData?.infoClickSettings?.secondaryLabelFields,
          shortDisplayFields: layerData?.infoClickSettings?.shortDisplayFields,
          legend: layerData?.infoClickSettings?.legend,
          legendIcon: layerData?.infoClickSettings?.legendIcon,
          options: layerData?.infoClickSettings?.options,
        },
      });

      await updateLayer({
        layerId: layer?.id ?? "",
        data: payload,
      });
      toast.success(t("layers.updateLayerSuccess", { name: layerData.name }), {
        position: "bottom-left",
        theme: palette.mode,
        hideProgressBar: true,
      });

      if (watchRoleIdInput) {
        await createRoleOnLayer({
          layerId: layer?.id ?? "",
          roleId: watchRoleIdInput,
        });
      }
    } catch (error) {
      console.error("Failed to update layer:", error);
      toast.error(t("layers.updateLayerFailed", { name: layer?.name }), {
        position: "bottom-left",
        theme: palette.mode,
        hideProgressBar: true,
      });
    }
  };
  // removed createOnSubmitHandler; handled inline in FormContainer onSubmit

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
        isDirty={(isDirty || selectedLayersDirty) && availabilityPeriodValid}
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
            void handleSubmit((data: FieldValues) => {
              const toNumber = (v: unknown) => {
                if (typeof v === "string") {
                  const trimmed = v.trim();
                  if (trimmed === "") return undefined;
                  const n = Number(trimmed);
                  return Number.isNaN(n) ? undefined : n;
                }
                if (typeof v === "number") {
                  return Number.isNaN(v) ? undefined : v;
                }
                return undefined;
              };
              const toArray = (v: unknown) =>
                Array.isArray(v)
                  ? (v as string[])
                  : typeof v === "string"
                    ? v
                        .split(",")
                        .map((s) => s.trim())
                        .filter((s) => s.length > 0)
                    : undefined;

              const wmtsValue = (
                data.options as { wmts?: { layer?: string; style?: string } }
              )?.wmts;
              const wmtsIssues = isWmtsLayer ? wmtsFormIssues(wmtsValue) : [];
              if (wmtsIssues.includes("highDpiVariants")) {
                toast.warning(t("layers.wmts.highDpiIncomplete"), {
                  position: "bottom-left",
                  theme: palette.mode,
                  hideProgressBar: true,
                });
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
                  {
                    position: "bottom-left",
                    theme: palette.mode,
                    hideProgressBar: true,
                  },
                );
              }
              if (wmtsIssues.length > 0) return;

              if (!isWmtsLayer && selectedRowObjects?.length === 0) {
                toast.warning(t("layers.noLayersSelected"), {
                  position: "bottom-left",
                  theme: palette.mode,
                  hideProgressBar: true,
                });
                return;
              }

              const normalized = buildLayerUpdatePayload(layerCategory, {
                name: data.name,
                serviceId: data.serviceId,
                internalName: data.internalName,
                description: data.description,
                visibleForGroups: data.visibleForGroups as string[] | undefined,
                opacity: toNumber(data.opacity),
                minZoom: toNumber(data.minZoom),
                maxZoom: toNumber(data.maxZoom),
                minMaxZoomAlertOnToggleOnly: data.minMaxZoomAlertOnToggleOnly,
                tiled: data.tiled,
                singleTile: data.singleTile,
                hidpi: data.hidpi,
                customRatio: toNumber(data.customRatio),
                timeSliderVisible: data.timeSliderVisible,
                timeSliderStart: data.timeSliderStart,
                timeSliderEnd: data.timeSliderEnd,
                hideExpandArrow: data.hideExpandArrow,
                zIndex: toNumber(data.zIndex),
                showMetadata: data.showMetadata,
                infoClickActive: data.infoClickActive,
                style: isWmtsLayer ? (wmtsValue?.style ?? "") : data.style,
                legendUrl: data.legendUrl,
                legendIconUrl: data.legendIconUrl,
                legendOptions: data.legendOptions,
                metadata: data.metadata,
                searchSettings: {
                  searchFields: toArray(
                    (data.searchSettings as { searchFields?: unknown })
                      ?.searchFields,
                  ),
                  geometryField: (
                    data.searchSettings as { geometryField?: string }
                  )?.geometryField,
                  outputFormat: (
                    data.searchSettings as { outputFormat?: string }
                  )?.outputFormat,
                  aliasDict: (
                    data.searchSettings as { aliasDict?: string }
                  )?.aliasDict,
                },
                infoClickSettings: {
                  ...(data.infoClickSettings as Record<string, unknown>),
                  active: data.infoClickActive !== false,
                  legend: typeof data.legendUrl === "string" ? data.legendUrl : "",
                  legendIcon:
                    typeof data.legendIconUrl === "string"
                      ? data.legendIconUrl
                      : "",
                  options:
                    infoClickTarget === "sublayers"
                      ? toInfoClickLayers(
                          ((data.infoClickSettings as { options?: SublayersInfo })
                            ?.options) ?? savedSublayersInfo,
                          (
                            selectedRowObjects ??
                            layer?.selectedLayers ??
                            []
                          ).filter(Boolean),
                        )
                      : [],
                },
                options: {
                  keyword: (data.options as { keyword?: string })?.keyword,
                  category: (data.options as { category?: string })?.category,
                  layerDisplayDescription: (
                    data.options as { layerDisplayDescription?: string }
                  )?.layerDisplayDescription,
                  geoWebCache: (data.options as { geoWebCache?: boolean })
                    ?.geoWebCache,
                  showAttributeTableButton: (
                    data.options as { showAttributeTableButton?: boolean }
                  )?.showAttributeTableButton,
                  // Only an unticked box makes the layer unavailable.
                  visible:
                    (data.options as { visible?: boolean })?.visible === false
                      ? "false"
                      : "true",
                  visibleFrom: fromDateTimeLocal(
                    (data.options as { visibleFrom?: string })?.visibleFrom,
                  ),
                  visibleUntil: fromDateTimeLocal(
                    (data.options as { visibleUntil?: string })?.visibleUntil,
                  ),
                  ...(isVectorLayer ? vectorOptionsFromForm(data.options) : {}),
                  ...(isWmtsLayer ? { wmts: wmtsStoredFromForm(wmtsValue) } : {}),
                  ...(settingsVisibility.showEditingSettingsPanel && {
                    ...editingOptions,
                    editableFields: editingEditableFields,
                    nonEditableFields: editingNonEditableFields,
                  }),
                },
                selectedLayers: isWmtsLayer
                  ? [String(wmtsValue?.layer ?? "").trim()]
                  : selectedRowObjects,
              });

              void handleUpdateLayer(normalized);
            }, (invalid) => {
              const invalidOptions = invalid.options as
                | Record<string, unknown>
                | undefined;
              if (invalid.infoClickSettings || invalidOptions?.layers) {
                setActiveTab("infoclick");
                toast.error(t("layers.featureInfo.saveBlocked"), {
                  position: "bottom-left",
                  theme: palette.mode,
                  hideProgressBar: true,
                });
              }
            })(e);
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
          <Box sx={{ display: showGeneralTab ? "block" : "none" }}>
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
              allValues={showSettingsSearchUi ? getValues() : undefined}
              searchTerm={settingsSearchTerm}
            >
              <FormPanel title={t("common.information")}>
                <FormFieldGrid>
                  <SettingsSearchField
                    labelKeys={["common.name"]}
                    fields={["name"]}
                    synonyms={["namn", "name"]}
                    searchTerm={settingsSearchTerm}
                    allValues={showSettingsSearchUi ? getValues() : undefined}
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
                          (errors.name as unknown as { message?: string })
                            ?.message
                        }
                      />
                    </FormFieldRow>
                  </SettingsSearchField>
                  <SettingsSearchField
                    labelKeys={["layers.internalName"]}
                    fields={["internalName"]}
                    synonyms={["intern", "internal"]}
                    searchTerm={settingsSearchTerm}
                    allValues={showSettingsSearchUi ? getValues() : undefined}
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
                    searchTerm={settingsSearchTerm}
                    allValues={showSettingsSearchUi ? getValues() : undefined}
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
                        <Alert
                          severity="info"
                          variant="outlined"
                          sx={{ py: 0.5, mt: 1 }}
                        >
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
                    searchTerm={settingsSearchTerm}
                    allValues={showSettingsSearchUi ? getValues() : undefined}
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
                        searchTerm={settingsSearchTerm}
                        allValues={showSettingsSearchUi ? getValues() : undefined}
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
                        searchTerm={settingsSearchTerm}
                        allValues={showSettingsSearchUi ? getValues() : undefined}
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
                    searchTerm={settingsSearchTerm}
                    allValues={showSettingsSearchUi ? getValues() : undefined}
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
              allValues={showSettingsSearchUi ? getValues() : undefined}
              searchTerm={settingsSearchTerm}
            >
              <FormPanel title={t("layers.availability")}>
                <FormFieldGrid columns={2}>
                  <SettingsSearchField
                    labelKeys={["layers.available"]}
                    fields={["options.visible"]}
                    searchTerm={settingsSearchTerm}
                    allValues={showSettingsSearchUi ? getValues() : undefined}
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
                              label={fieldLabel(
                                "layers.available",
                                "layers.help.available",
                              )}
                            />
                          )}
                        />
                      </FormGroup>
                    </FormFieldRow>
                  </SettingsSearchField>
                  <SettingsSearchField
                    labelKeys={["layers.availableFrom"]}
                    fields={["options.visibleFrom"]}
                    searchTerm={settingsSearchTerm}
                    allValues={showSettingsSearchUi ? getValues() : undefined}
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
                    searchTerm={settingsSearchTerm}
                    allValues={showSettingsSearchUi ? getValues() : undefined}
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
                    searchTerm={settingsSearchTerm}
                    allValues={showSettingsSearchUi ? getValues() : undefined}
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
              allValues={showSettingsSearchUi ? getValues() : undefined}
              searchTerm={settingsSearchTerm}
            >
              <FormPanel title={t("layers.permissions")}>
                <FormFieldGrid>
                  <SettingsSearchField
                    labelKeys={["layers.permission"]}
                    fields={["roleId"]}
                    synonyms={["behörighet", "roll", "role"]}
                    searchTerm={settingsSearchTerm}
                    allValues={showSettingsSearchUi ? getValues() : undefined}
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
          </Box>

          <Box sx={{ display: showDisplayTab ? "block" : "none" }}>
            {isWmtsLayer && (
              <WmtsLayerSettings
                key={`${layer.id}:${layer.lastSavedDate ?? ""}`}
                control={control}
                register={register}
                setValue={setValue}
                getValues={getValues}
                serviceUrl={service?.url ?? ""}
                searchTerm={settingsSearchTerm}
                allValues={showSettingsSearchUi ? getValues() : undefined}
                undo={history}
              />
            )}
            {isVectorLayer && (
              <VectorLayerSettings
                control={control}
                register={register}
                searchTerm={settingsSearchTerm}
                allValues={showSettingsSearchUi ? getValues() : undefined}
              />
            )}
            {showWmsDisplayOptions && (
              <SearchablePanel
                panelTitleKeywords={settingsSearchLabels(
                  "services.settings.request",
                )}
                keywords={[
                  ...settingsSearchLabels(
                    "layers.hidpi",
                    "layers.tiled",
                    "layers.singleTile",
                    "layers.geoWebCache",
                    "layers.customRatio",
                  ),
                  "förfrågan",
                  "request",
                  "hidpi",
                  "tiled",
                ]}
                fields={[
                  "hidpi",
                  "tiled",
                  "singleTile",
                  "options.geoWebCache",
                  "customRatio",
                ]}
                allValues={showSettingsSearchUi ? getValues() : undefined}
                searchTerm={settingsSearchTerm}
              >
                <FormPanel title={t("services.settings.request")}>
                  <FormFieldGrid>
                    <SettingsSearchField
                      labelKeys={[
                        "layers.hidpi",
                        "layers.tiled",
                        "layers.singleTile",
                        "layers.geoWebCache",
                      ]}
                      fields={[
                        "hidpi",
                        "tiled",
                        "singleTile",
                        "options.geoWebCache",
                      ]}
                      synonyms={["hidpi", "tiled", "geoWebCache", "gwc"]}
                      searchTerm={settingsSearchTerm}
                      allValues={showSettingsSearchUi ? getValues() : undefined}
                    >
                      <FormFieldRow>
                        <FormGroup>
                          <Controller
                            name="hidpi"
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
                                label={fieldLabel(
                                  "layers.hidpi",
                                  "layers.help.hidpi",
                                )}
                              />
                            )}
                          />
                          <Controller
                            name="tiled"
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
                                label={fieldLabel(
                                  "layers.tiled",
                                  "layers.help.tiled",
                                )}
                              />
                            )}
                          />
                          <Controller
                            name="singleTile"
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
                                label={fieldLabel(
                                  "layers.singleTile",
                                  "layers.help.singleTile",
                                )}
                              />
                            )}
                          />
                          <Controller
                            name="options.geoWebCache"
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
                                label={fieldLabel(
                                  "layers.geoWebCache",
                                  "layers.help.geoWebCache",
                                )}
                              />
                            )}
                          />
                        </FormGroup>
                      </FormFieldRow>
                    </SettingsSearchField>
                    {watchSingleTile ? (
                      <SettingsSearchField
                        labelKeys={["layers.customRatio"]}
                        fields={["customRatio"]}
                        searchTerm={settingsSearchTerm}
                        allValues={
                          showSettingsSearchUi ? getValues() : undefined
                        }
                      >
                        <FormFieldRow>
                          <TextFieldWithHelp
                            labelKey="layers.customRatio"
                            helpKey="layers.help.customRatio"
                            fullWidth
                            type="number"
                            slotProps={{
                              htmlInput: { step: 1 },
                            }}
                            {...register("customRatio")}
                          />
                        </FormFieldRow>
                      </SettingsSearchField>
                    ) : null}
                  </FormFieldGrid>
                </FormPanel>
              </SearchablePanel>
            )}

            {showWmsDisplayOptions && (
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
                allValues={showSettingsSearchUi ? getValues() : undefined}
                searchTerm={settingsSearchTerm}
              >
                <FormPanel title={t("layers.customDpi")}>
                  <FormFieldGrid>
                    <SettingsSearchField
                      labelKeys={["layers.useCustomDpiList"]}
                      fields={["useCustomDpiList"]}
                      synonyms={["dpi list", "dpi-lista"]}
                      searchTerm={settingsSearchTerm}
                      allValues={showSettingsSearchUi ? getValues() : undefined}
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
                        labelKeys={[
                          "layers.pxRatio",
                          "layers.dpi",
                          "layers.addDpiRow",
                        ]}
                        synonyms={[
                          "dpi",
                          "px ratio",
                          "pixel ratio",
                          "pixelratio",
                        ]}
                        searchTerm={settingsSearchTerm}
                        allValues={
                          showSettingsSearchUi ? getValues() : undefined
                        }
                      >
                        <FormFieldGrid>
                          {customDpiList.map((item, index) => (
                            <FormFieldRow key={index} fullWidth>
                              <Box
                                sx={{
                                  display: "flex",
                                  alignItems: "center",
                                  gap: 2,
                                }}
                              >
                                <TextFieldWithHelp
                                  labelKey="layers.pxRatio"
                                  helpKey="layers.help.pxRatio"
                                  type="number"
                                  value={item.pxRatio}
                                  onChange={(e) =>
                                    handleUpdateDpiList(
                                      index,
                                      "pxRatio",
                                      e.target.value,
                                    )
                                  }
                                  sx={{ width: 150 }}
                                />
                                <TextFieldWithHelp
                                  labelKey="layers.dpi"
                                  helpKey="layers.help.dpi"
                                  type="number"
                                  value={item.dpi}
                                  onChange={(e) =>
                                    handleUpdateDpiList(
                                      index,
                                      "dpi",
                                      e.target.value,
                                    )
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
            )}

            <SearchablePanel
              panelTitleKeywords={settingsSearchLabels("layers.settings")}
              keywords={[
                ...settingsSearchLabels(
                  "layers.opacity",
                  "layers.minZoom",
                  "layers.maxZoom",
                  ...(isWmtsLayer ? [] : ["layers.zIndex"]),
                  "layers.style",
                  "layers.legendOptions",
                  "layers.legend",
                  "layers.legendIcon",
                  "layers.minMaxZoomAlertOnToggleOnly",
                ),
                "opacitet",
                "opacity",
                "teckenförklaring",
              ]}
              fields={[
                "opacity",
                "minZoom",
                "maxZoom",
                ...(isWmtsLayer ? [] : ["zIndex"]),
                "style",
                "legendOptions",
                "legendUrl",
                "legendIconUrl",
              ]}
              allValues={showSettingsSearchUi ? getValues() : undefined}
              searchTerm={settingsSearchTerm}
            >
              <FormPanel title={t("layers.settings")}>
                <FormFieldGrid>
                  {showWmsDisplayOptions && (
                    <SettingsSearchField
                      labelKeys={["layers.style"]}
                      fields={["style"]}
                      searchTerm={settingsSearchTerm}
                      allValues={showSettingsSearchUi ? getValues() : undefined}
                    >
                      <FormFieldRow>
                        <Controller
                          name="style"
                          control={control}
                          render={({ field }) => (
                            <SelectWithHelp
                              labelKey="layers.style"
                              helpKey="layers.help.style"
                              {...field}
                              displayEmpty
                              value={(field.value as string) ?? ""}
                              renderValue={(value: unknown) =>
                                value === "" ? "<default>" : String(value)
                              }
                            >
                              <MenuItem value="">{"<default>"}</MenuItem>
                              {(styles ?? []).map((s) => (
                                <MenuItem key={s.name} value={s.name}>
                                  {s.name}
                                </MenuItem>
                              ))}
                            </SelectWithHelp>
                          )}
                        />
                      </FormFieldRow>
                    </SettingsSearchField>
                  )}
                  <SettingsSearchField
                    labelKeys={["layers.opacity"]}
                    fields={["opacity"]}
                    synonyms={["opacitet", "opacity"]}
                    searchTerm={settingsSearchTerm}
                    allValues={showSettingsSearchUi ? getValues() : undefined}
                  >
                    <FormFieldRow>
                      <TextFieldWithHelp
                        labelKey="layers.opacity"
                        helpKey="layers.help.opacity"
                        fullWidth
                        type="number"
                        slotProps={{
                          htmlInput: {
                            min: 0,
                            max: 1,
                            step: 0.01,
                          },
                        }}
                        {...register("opacity", {
                          valueAsNumber: true,
                          min: { value: 0, message: t("layers.opacityRange") },
                          max: { value: 1, message: t("layers.opacityRange") },
                        })}
                        error={!!errors.opacity}
                        helperText={
                          (errors.opacity as unknown as { message?: string })
                            ?.message
                        }
                      />
                    </FormFieldRow>
                  </SettingsSearchField>
                  <SettingsSearchField
                    labelKeys={["layers.minZoom"]}
                    fields={["minZoom"]}
                    searchTerm={settingsSearchTerm}
                    allValues={showSettingsSearchUi ? getValues() : undefined}
                  >
                    <FormFieldRow>
                      <TextFieldWithHelp
                        labelKey="layers.minZoom"
                        helpKey="layers.help.minZoom"
                        fullWidth
                        type="number"
                        slotProps={{
                          htmlInput: { step: 1 },
                        }}
                        helperText={t("layers.zoomNegativeOneHint")}
                        {...register("minZoom")}
                      />
                    </FormFieldRow>
                  </SettingsSearchField>
                  <SettingsSearchField
                    labelKeys={["layers.maxZoom"]}
                    fields={["maxZoom"]}
                    searchTerm={settingsSearchTerm}
                    allValues={showSettingsSearchUi ? getValues() : undefined}
                  >
                    <FormFieldRow>
                      <TextFieldWithHelp
                        labelKey="layers.maxZoom"
                        helpKey="layers.help.maxZoom"
                        fullWidth
                        type="number"
                        slotProps={{
                          htmlInput: { step: 1 },
                        }}
                        helperText={t("layers.zoomNegativeOneHint")}
                        {...register("maxZoom")}
                      />
                    </FormFieldRow>
                  </SettingsSearchField>
                  {!isWmtsLayer && (
                  <SettingsSearchField
                    labelKeys={["layers.zIndex"]}
                    fields={["zIndex"]}
                    searchTerm={settingsSearchTerm}
                    allValues={showSettingsSearchUi ? getValues() : undefined}
                  >
                    <FormFieldRow>
                      <TextFieldWithHelp
                        labelKey="layers.zIndex"
                        helpKey="layers.help.zIndex"
                        fullWidth
                        type="number"
                        slotProps={{
                          htmlInput: { step: 1 },
                        }}
                        {...register("zIndex")}
                      />
                    </FormFieldRow>
                  </SettingsSearchField>
                  )}
                  {!isVectorLayer && !isWmtsLayer && (
                  <SettingsSearchField
                    labelKeys={["layers.legendOptions"]}
                    fields={["legendOptions"]}
                    synonyms={["teckenförklaring", "legend"]}
                    searchTerm={settingsSearchTerm}
                    allValues={showSettingsSearchUi ? getValues() : undefined}
                  >
                    <FormFieldRow>
                      <TextFieldWithHelp
                        labelKey="layers.legendOptions"
                        helpKey="layers.help.legendOptions"
                        fullWidth
                        {...register("legendOptions")}
                      />
                    </FormFieldRow>
                  </SettingsSearchField>
                  )}
                  {isWmtsLayer && (
                  <>
                  <SettingsSearchField
                    labelKeys={["layers.legend"]}
                    fields={["legendUrl"]}
                    synonyms={["teckenförklaring", "legend"]}
                    searchTerm={settingsSearchTerm}
                    allValues={showSettingsSearchUi ? getValues() : undefined}
                  >
                    <FormFieldRow newRow>
                      <FileUrlField
                        labelKey="layers.legend"
                        helpKey="layers.help.legend"
                        registration={register("legendUrl")}
                        onFile={(name) =>
                          setValue("legendUrl", name, { shouldDirty: true })
                        }
                      />
                    </FormFieldRow>
                  </SettingsSearchField>
                  <SettingsSearchField
                    labelKeys={["layers.legendIcon"]}
                    fields={["legendIconUrl"]}
                    synonyms={["teckenförklaringsikon", "legendIcon"]}
                    searchTerm={settingsSearchTerm}
                    allValues={showSettingsSearchUi ? getValues() : undefined}
                  >
                    <FormFieldRow newRow>
                      <FileUrlField
                        labelKey="layers.legendIcon"
                        helpKey="layers.help.legendIcon"
                        registration={register("legendIconUrl")}
                        onFile={(name) =>
                          setValue("legendIconUrl", name, { shouldDirty: true })
                        }
                      />
                    </FormFieldRow>
                  </SettingsSearchField>
                  </>
                  )}
                  <SettingsSearchField
                    labelKeys={["layers.minMaxZoomAlertOnToggleOnly"]}
                    searchTerm={settingsSearchTerm}
                    allValues={showSettingsSearchUi ? getValues() : undefined}
                  >
                    <FormFieldRow newRow={isWmtsLayer}>
                      <FormGroup>
                        <Controller
                          name="minMaxZoomAlertOnToggleOnly"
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
                              label={fieldLabel(
                                "layers.minMaxZoomAlertOnToggleOnly",
                                "layers.help.minMaxZoomAlertOnToggleOnly",
                              )}
                            />
                          )}
                        />
                      </FormGroup>
                    </FormFieldRow>
                  </SettingsSearchField>
                </FormFieldGrid>
              </FormPanel>
            </SearchablePanel>

            {settingsVisibility.showDisplayRequestOptions && (
              <SearchablePanel
                panelTitleKeywords={settingsSearchLabels("layers.timeSlider")}
                keywords={[
                  ...settingsSearchLabels(
                    "layers.timeSlider",
                    "layers.timeSliderVisible",
                    "layers.timeSliderStart",
                    "layers.timeSliderEnd",
                  ),
                  "tidsreglage",
                  "slider",
                ]}
                fields={[
                  "timeSliderVisible",
                  "timeSliderStart",
                  "timeSliderEnd",
                ]}
                allValues={showSettingsSearchUi ? getValues() : undefined}
                searchTerm={settingsSearchTerm}
              >
                <FormPanel title={t("layers.timeSlider")}>
                  <FormFieldGrid>
                    <SettingsSearchField
                      labelKeys={["layers.timeSliderVisible"]}
                      fields={["timeSliderVisible"]}
                      synonyms={["tidsreglage synlig", "visible"]}
                      searchTerm={settingsSearchTerm}
                      allValues={showSettingsSearchUi ? getValues() : undefined}
                    >
                      <FormFieldRow>
                        <FormGroup>
                          <Controller
                            name="timeSliderVisible"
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
                                label={fieldLabel(
                                  "layers.timeSliderVisible",
                                  "layers.help.timeSliderVisible",
                                )}
                              />
                            )}
                          />
                        </FormGroup>
                      </FormFieldRow>
                    </SettingsSearchField>
                    <SettingsSearchField
                      labelKeys={["layers.timeSliderStart"]}
                      fields={["timeSliderStart"]}
                      searchTerm={settingsSearchTerm}
                      allValues={showSettingsSearchUi ? getValues() : undefined}
                    >
                      <FormFieldRow>
                        <TextFieldWithHelp
                          labelKey="layers.timeSliderStart"
                          helpKey="layers.help.timeSliderStart"
                          fullWidth
                          {...register("timeSliderStart")}
                        />
                      </FormFieldRow>
                    </SettingsSearchField>
                    <SettingsSearchField
                      labelKeys={["layers.timeSliderEnd"]}
                      fields={["timeSliderEnd"]}
                      searchTerm={settingsSearchTerm}
                      allValues={showSettingsSearchUi ? getValues() : undefined}
                    >
                      <FormFieldRow>
                        <TextFieldWithHelp
                          labelKey="layers.timeSliderEnd"
                          helpKey="layers.help.timeSliderEnd"
                          fullWidth
                          {...register("timeSliderEnd")}
                        />
                      </FormFieldRow>
                    </SettingsSearchField>
                  </FormFieldGrid>
                </FormPanel>
              </SearchablePanel>
            )}

            {settingsVisibility.showDisplayRequestOptions && (
              <SearchablePanel
                panelTitleKeywords={settingsSearchLabels(
                  "layers.layerSwitcher",
                )}
                keywords={[
                  ...settingsSearchLabels(
                    "layers.layerSwitcher",
                    "layers.hideExpandArrow",
                  ),
                  "layerswitcher",
                ]}
                fields={["hideExpandArrow"]}
                allValues={showSettingsSearchUi ? getValues() : undefined}
                searchTerm={settingsSearchTerm}
              >
                <FormPanel title={t("layers.layerSwitcher")}>
                  <FormFieldGrid>
                    <SettingsSearchField
                      labelKeys={["layers.hideExpandArrow"]}
                      fields={["hideExpandArrow"]}
                      synonyms={["expand", "pil", "arrow"]}
                      searchTerm={settingsSearchTerm}
                      allValues={showSettingsSearchUi ? getValues() : undefined}
                    >
                      <FormFieldRow>
                        <FormGroup>
                          <Controller
                            name="hideExpandArrow"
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
                                label={fieldLabel(
                                  "layers.hideExpandArrow",
                                  "layers.help.hideExpandArrow",
                                )}
                              />
                            )}
                          />
                        </FormGroup>
                      </FormFieldRow>
                    </SettingsSearchField>
                  </FormFieldGrid>
                </FormPanel>
              </SearchablePanel>
            )}
          </Box>

          <Box sx={{ display: showMetadataTab ? "block" : "none" }}>
            <SearchablePanel
              panelTitleKeywords={settingsSearchLabels("layers.metadataTab")}
              keywords={[
                ...settingsSearchLabels(
                  "layers.metadataTab",
                  "layers.showMetadata",
                  "layers.showAttributeTableButton",
                  "layers.metadata.title",
                  "layers.metadata.owner",
                  "layers.metadata.description",
                  "layers.metadata.urlTitle",
                  "layers.metadata.url",
                  "layers.layerDisplayDescription",
                ),
                "metadata",
                "ägare",
                "owner",
                "beskrivning",
                "description",
                "url",
                "attribut",
                "attribute",
                "tabell",
              ]}
              fields={[
                "showMetadata",
                "options.showAttributeTableButton",
                "metadata.title",
                "metadata.owner",
                "metadata.description",
                "metadata.url",
                "metadata.urlTitle",
                "options.layerDisplayDescription",
              ]}
              allValues={showSettingsSearchUi ? getValues() : undefined}
              searchTerm={settingsSearchTerm}
            >
              <FormPanel title={t("layers.metadataTab")}>
                <FormFieldGrid>
                  <SettingsSearchField
                    labelKeys={[
                      "layers.showMetadata",
                      "layers.showAttributeTableButton",
                    ]}
                    fields={[
                      "showMetadata",
                      "options.showAttributeTableButton",
                    ]}
                    synonyms={["attributtabell", "attribute table"]}
                    searchTerm={settingsSearchTerm}
                    allValues={showSettingsSearchUi ? getValues() : undefined}
                  >
                    <FormFieldRow>
                      <FormGroup>
                        <Controller
                          name="showMetadata"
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
                              label={fieldLabel(
                                "layers.showMetadata",
                                "layers.help.showMetadata",
                              )}
                            />
                          )}
                        />
                        <Controller
                          name="options.showAttributeTableButton"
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
                              label={fieldLabel(
                                "layers.showAttributeTableButton",
                                "layers.help.showAttributeTableButton",
                              )}
                            />
                          )}
                        />
                      </FormGroup>
                    </FormFieldRow>
                  </SettingsSearchField>
                  <SettingsSearchField
                    labelKeys={["layers.metadata.title"]}
                    fields={["metadata.title"]}
                    searchTerm={settingsSearchTerm}
                    allValues={showSettingsSearchUi ? getValues() : undefined}
                  >
                    <FormFieldRow>
                      <TextFieldWithHelp
                        labelKey="layers.metadata.title"
                        helpKey="layers.help.metadataTitle"
                        fullWidth
                        {...register("metadata.title")}
                      />
                    </FormFieldRow>
                  </SettingsSearchField>
                  <SettingsSearchField
                    labelKeys={["layers.metadata.owner"]}
                    fields={["metadata.owner"]}
                    searchTerm={settingsSearchTerm}
                    allValues={showSettingsSearchUi ? getValues() : undefined}
                  >
                    <FormFieldRow>
                      <TextFieldWithHelp
                        labelKey="layers.metadata.owner"
                        helpKey="layers.help.metadataOwner"
                        fullWidth
                        {...register("metadata.owner")}
                      />
                    </FormFieldRow>
                  </SettingsSearchField>
                  <SettingsSearchField
                    labelKeys={["layers.metadata.description"]}
                    fields={["metadata.description"]}
                    searchTerm={settingsSearchTerm}
                    allValues={showSettingsSearchUi ? getValues() : undefined}
                  >
                    <FormFieldRow>
                      <TextFieldWithHelp
                        labelKey="layers.metadata.description"
                        helpKey="layers.help.metadataDescription"
                        fullWidth
                        multiline
                        rows={6}
                        {...register("metadata.description")}
                      />
                    </FormFieldRow>
                  </SettingsSearchField>
                  <SettingsSearchField
                    labelKeys={["layers.metadata.urlTitle"]}
                    fields={["metadata.urlTitle"]}
                    searchTerm={settingsSearchTerm}
                    allValues={showSettingsSearchUi ? getValues() : undefined}
                  >
                    <FormFieldRow>
                      <TextFieldWithHelp
                        labelKey="layers.metadata.urlTitle"
                        helpKey="layers.help.metadataUrlTitle"
                        fullWidth
                        {...register("metadata.urlTitle")}
                      />
                    </FormFieldRow>
                  </SettingsSearchField>
                  <SettingsSearchField
                    labelKeys={["layers.metadata.url"]}
                    fields={["metadata.url"]}
                    searchTerm={settingsSearchTerm}
                    allValues={showSettingsSearchUi ? getValues() : undefined}
                  >
                    <FormFieldRow>
                      <TextFieldWithHelp
                        labelKey="layers.metadata.url"
                        helpKey="layers.help.metadataUrl"
                        fullWidth
                        {...register("metadata.url")}
                      />
                    </FormFieldRow>
                  </SettingsSearchField>
                  <SettingsSearchField
                    labelKeys={["layers.layerDisplayDescription"]}
                    fields={["options.layerDisplayDescription"]}
                    searchTerm={settingsSearchTerm}
                    allValues={showSettingsSearchUi ? getValues() : undefined}
                  >
                    <FormFieldRow>
                      <TextFieldWithHelp
                        labelKey="layers.layerDisplayDescription"
                        helpKey="layers.help.layerDisplayDescription"
                        fullWidth
                        multiline
                        rows={3}
                        {...register("options.layerDisplayDescription")}
                      />
                    </FormFieldRow>
                  </SettingsSearchField>
                </FormFieldGrid>
              </FormPanel>
            </SearchablePanel>
          </Box>

          <Box sx={{ display: showInfoclickTab ? "block" : "none" }}>
            {settingsVisibility.showInfoClickSettingsPanel && (
              <SearchablePanel
                panelTitleKeywords={settingsSearchLabels("common.infoclick")}
                keywords={[
                  ...settingsSearchLabels(
                    "common.infoclick",
                    "layers.infobox",
                    "layers.infoClickIcon",
                    "layers.infoClickActive",
                    "layers.legend",
                    "layers.legendIcon",
                    "layers.sortByAttribute",
                    "layers.infoClickFormat",
                    "layers.infoClickSortMethod",
                  ),
                  "infoclick",
                  "infoklick",
                  "infobox",
                  "ikon",
                  "icon",
                  "sortering",
                  "sort",
                  "format",
                  "teckenförklaring",
                  "legend",
                  "infoklickbar",
                ]}
                fields={[
                  "infoClickSettings.definition",
                  "infoClickSettings.icon",
                  "infoClickSettings.sortProperty",
                  "infoClickSettings.format",
                  "infoClickSettings.sortMethod",
                  "infoClickActive",
                  "legendUrl",
                  "legendIconUrl",
                  "infoClickSettings.displayFields",
                  "infoClickSettings.secondaryLabelFields",
                  "infoClickSettings.shortDisplayFields",
                ]}
                allValues={showSettingsSearchUi ? getValues() : undefined}
                searchTerm={settingsSearchTerm}
              >
                <FormPanel title={t("common.infoclick")}>
                  {infoClickTarget === undefined ? (
                    serviceLoading && <CircularProgress size={24} />
                  ) : infoClickTarget === "unsupported" ? (
                    <Alert severity="info">
                      {t("layers.featureInfo.unsupported", {
                        type: service?.type ?? "",
                      })}
                    </Alert>
                  ) : (
                  <FormFieldGrid>
                    <FormFieldRow fullWidth>
                      <Alert severity="info" variant="outlined">
                        {t(
                          infoClickTarget === "sublayers"
                            ? infoboxTypeNames.length > 1
                              ? "layers.featureInfo.howItWorksWms"
                              : "layers.featureInfo.howItWorksWmsSingle"
                            : isSearchLayer
                              ? "layers.featureInfo.howItWorksSearch"
                              : "layers.featureInfo.howItWorksWmsSingle",
                        )}
                      </Alert>
                    </FormFieldRow>
                    {infoClickTarget === "sublayers" && (
                      <SettingsSearchField
                        labelKeys={["layers.infobox", "common.infoclick"]}
                        fields={["infoClickSettings.options"]}
                        synonyms={["infoklick", "inforuta", "mall"]}
                        searchTerm={settingsSearchTerm}
                        allValues={showSettingsSearchUi ? getValues() : undefined}
                      >
                        <FormFieldRow fullWidth>
                          <Controller
                            name="infoClickSettings.options"
                            control={control}
                            rules={{
                              validate: (value: SublayersInfo | undefined) =>
                                Object.entries(value ?? {}).every(
                                  ([name, info]) =>
                                    info.definition ===
                                      (savedSublayersInfo[name]?.definition ?? "") ||
                                    !hasBlockingIssues(validateTemplate(info.definition)),
                                ),
                            }}
                            render={({ field }) => (
                              <SublayerInfoClickSettings
                                value={(field.value as SublayersInfo | undefined) ?? {}}
                                onChange={field.onChange}
                                sublayers={infoboxTypeNames}
                                serviceUrl={service?.url ?? ""}
                                layerName={layer?.name ?? ""}
                                unusedLayerTemplate={savedInfoboxDefinition}
                                onOpenSublayerSettings={handleLayerClick}
                              />
                            )}
                          />
                        </FormFieldRow>
                      </SettingsSearchField>
                    )}
                    {infoClickTarget === "layer" && (
                    <SettingsSearchField
                      labelKeys={["layers.infoClickActive"]}
                      fields={["infoClickActive"]}
                      synonyms={["infoklickbar", "queryable"]}
                      searchTerm={settingsSearchTerm}
                      allValues={showSettingsSearchUi ? getValues() : undefined}
                    >
                      <FormFieldRow>
                        <FormGroup>
                          <Controller
                            name="infoClickActive"
                            control={control}
                            render={({ field }) => (
                              <FormControlLabel
                                control={
                                  <Checkbox
                                    checked={field.value === true}
                                    onChange={(e) =>
                                      field.onChange(e.target.checked)
                                    }
                                  />
                                }
                                label={fieldLabel(
                                  "layers.infoClickActive",
                                  "layers.help.infoClickActive",
                                )}
                              />
                            )}
                          />
                        </FormGroup>
                      </FormFieldRow>
                    </SettingsSearchField>
                    )}
                    {infoClickTarget === "layer" && infoClickActive === false && (
                      <FormFieldRow fullWidth>
                        <Alert severity="info">
                          {t("layers.featureInfo.sublayerNotQueryable", {
                            name: layer?.name ?? "",
                          })}
                        </Alert>
                      </FormFieldRow>
                    )}
                    {infoClickTarget === "layer" && (
                    <SettingsSearchField
                      labelKeys={["layers.infobox"]}
                      fields={["infoClickSettings.definition"]}
                      searchTerm={settingsSearchTerm}
                      allValues={showSettingsSearchUi ? getValues() : undefined}
                    >
                      <FormFieldRow fullWidth>
                        <FieldLabelAbove
                          htmlFor="infoClickSettings.definition"
                          label={t("layers.infobox")}
                          help={t("layers.help.infobox")}
                        />
                        <Controller
                          name="infoClickSettings.definition"
                          control={control}
                          rules={{
                            // Templates saved before these checks existed stay saveable as they are.
                            validate: (value: string | undefined) =>
                              (value ?? "") === savedInfoboxDefinition ||
                              !hasBlockingIssues(validateTemplate(value ?? "")),
                          }}
                          render={({ field }) => (
                            <FeatureInfoDesigner
                              inputId="infoClickSettings.definition"
                              value={(field.value as string | undefined) ?? ""}
                              onChange={field.onChange}
                              serviceUrl={service?.url ?? ""}
                              typeNames={infoboxTypeNames}
                              caption={layer?.name ?? ""}
                              displayFields={
                                infoClickTarget === "layer"
                                  ? (watchVectorDisplayFields ?? "")
                                  : (watchPrimaryDisplayFields ?? "")
                              }
                            />
                          )}
                        />
                      </FormFieldRow>
                    </SettingsSearchField>
                    )}
                    {infoClickTarget === "layer" && !isSearchLayer && (
                    <SettingsSearchField
                      labelKeys={["layers.infoClickIcon"]}
                      fields={["infoClickSettings.icon"]}
                      synonyms={["ikon", "icon"]}
                      searchTerm={settingsSearchTerm}
                      allValues={showSettingsSearchUi ? getValues() : undefined}
                    >
                      <FormFieldRow>
                        <TextFieldWithHelp
                          labelKey="layers.infoClickIcon"
                          helpKey="layers.help.infoClickIcon"
                          fullWidth
                          {...register("infoClickSettings.icon")}
                        />
                      </FormFieldRow>
                    </SettingsSearchField>
                    )}
                    {infoClickTarget === "layer" && (
                    <>
                    <SettingsSearchField
                      labelKeys={["layers.displayFieldInResultList"]}
                      fields={["infoClickSettings.displayFields"]}
                      synonyms={["huvudvisningsfält", "displayFields"]}
                      searchTerm={settingsSearchTerm}
                      allValues={showSettingsSearchUi ? getValues() : undefined}
                    >
                      <FormFieldRow>
                        <Controller
                          name="infoClickSettings.displayFields"
                          control={control}
                          render={({ field }) => (
                            <AttributeMultiSelect
                              labelKey="layers.displayFieldInResultList"
                              helpKey="layers.help.primaryDisplayFields"
                              serviceUrl={service?.url ?? ""}
                              typeNames={infoboxTypeNames}
                              value={typeof field.value === "string" ? field.value : ""}
                              onChange={field.onChange}
                            />
                          )}
                        />
                      </FormFieldRow>
                    </SettingsSearchField>
                    <SettingsSearchField
                      labelKeys={["layers.secondaryDisplayFieldInResultList"]}
                      fields={["infoClickSettings.secondaryLabelFields"]}
                      synonyms={["sekundära", "secondaryLabelFields"]}
                      searchTerm={settingsSearchTerm}
                      allValues={showSettingsSearchUi ? getValues() : undefined}
                    >
                      <FormFieldRow>
                        <Controller
                          name="infoClickSettings.secondaryLabelFields"
                          control={control}
                          render={({ field }) => (
                            <AttributeMultiSelect
                              labelKey="layers.secondaryDisplayFieldInResultList"
                              helpKey="layers.help.secondaryDisplayFields"
                              serviceUrl={service?.url ?? ""}
                              typeNames={infoboxTypeNames}
                              value={typeof field.value === "string" ? field.value : ""}
                              onChange={field.onChange}
                            />
                          )}
                        />
                      </FormFieldRow>
                    </SettingsSearchField>
                    <SettingsSearchField
                      labelKeys={["layers.shortDisplayField"]}
                      fields={["infoClickSettings.shortDisplayFields"]}
                      synonyms={["visningsfält i kartan", "shortDisplayFields"]}
                      searchTerm={settingsSearchTerm}
                      allValues={showSettingsSearchUi ? getValues() : undefined}
                    >
                      <FormFieldRow>
                        <Controller
                          name="infoClickSettings.shortDisplayFields"
                          control={control}
                          render={({ field }) => (
                            <AttributeMultiSelect
                              labelKey="layers.shortDisplayField"
                              helpKey="layers.help.shortDisplayFields"
                              serviceUrl={service?.url ?? ""}
                              typeNames={infoboxTypeNames}
                              value={typeof field.value === "string" ? field.value : ""}
                              onChange={field.onChange}
                            />
                          )}
                        />
                      </FormFieldRow>
                    </SettingsSearchField>
                    {!isSearchLayer && (
                    <>
                    <SettingsSearchField
                      labelKeys={["layers.legend"]}
                      fields={["legendUrl"]}
                      synonyms={["teckenförklaring", "legend"]}
                      searchTerm={settingsSearchTerm}
                      allValues={showSettingsSearchUi ? getValues() : undefined}
                    >
                      <FormFieldRow>
                        <TextFieldWithHelp
                          labelKey="layers.legend"
                          helpKey="layers.help.legend"
                          fullWidth
                          {...register("legendUrl")}
                        />
                      </FormFieldRow>
                    </SettingsSearchField>
                    <SettingsSearchField
                      labelKeys={["layers.legendIcon"]}
                      fields={["legendIconUrl"]}
                      synonyms={["teckenförklaringsikon", "legendIcon"]}
                      searchTerm={settingsSearchTerm}
                      allValues={showSettingsSearchUi ? getValues() : undefined}
                    >
                      <FormFieldRow>
                        <TextFieldWithHelp
                          labelKey="layers.legendIcon"
                          helpKey="layers.help.legendIcon"
                          fullWidth
                          {...register("legendIconUrl")}
                        />
                      </FormFieldRow>
                      </SettingsSearchField>
                    </>
                    )}
                    </>
                    )}
                    {!isSearchLayer && !isVectorLayer && (
                    <FormAccordion
                      title={t("layers.featureInfo.formatAndSort")}
                      bordered
                    >
                    <FormFieldGrid>
                    {infoClickTarget === "sublayers" && (
                    <SettingsSearchField
                      labelKeys={["layers.infoClickFormat"]}
                      fields={["infoClickSettings.format"]}
                      searchTerm={settingsSearchTerm}
                      allValues={showSettingsSearchUi ? getValues() : undefined}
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
                                <MenuItem
                                  key={format.value}
                                  value={format.value}
                                >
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
                      searchTerm={settingsSearchTerm}
                      allValues={showSettingsSearchUi ? getValues() : undefined}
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
                      searchTerm={settingsSearchTerm}
                      allValues={showSettingsSearchUi ? getValues() : undefined}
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
                      searchTerm={settingsSearchTerm}
                      allValues={showSettingsSearchUi ? getValues() : undefined}
                    >
                      <FormFieldRow>
                        <FormGroup>
                          <Controller
                            name="infoClickSettings.sortDescending"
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
                                label={fieldLabel(
                                  "layers.sortDescending",
                                  "layers.help.sortDescending",
                                )}
                              />
                            )}
                          />
                        </FormGroup>
                      </FormFieldRow>
                    </SettingsSearchField>
                    </FormFieldGrid>
                    </FormAccordion>
                    )}
                  </FormFieldGrid>
                  )}
                </FormPanel>
              </SearchablePanel>
            )}

            {settingsVisibility.showDisplayFieldsPanel && (
              <SearchablePanel
                panelTitleKeywords={settingsSearchLabels(
                  "layers.settings.displayFields",
                )}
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
                fields={[
                  "searchSettings.primaryDisplayFields",
                  "searchSettings.secondaryDisplayFields",
                  "searchSettings.shortDisplayFields",
                ]}
                allValues={showSettingsSearchUi ? getValues() : undefined}
                searchTerm={settingsSearchTerm}
              >
                <FormPanel title={t("layers.settings.displayFields")}>
                  <FormFieldGrid>
                    <SettingsSearchField
                      labelKeys={["layers.primaryDisplayFields"]}
                      fields={["searchSettings.primaryDisplayFields"]}
                      searchTerm={settingsSearchTerm}
                      allValues={showSettingsSearchUi ? getValues() : undefined}
                    >
                      <FormFieldRow>
                        <TextFieldWithHelp
                          labelKey="layers.primaryDisplayFields"
                          helpKey="layers.help.primaryDisplayFields"
                          fullWidth
                          {...register("searchSettings.primaryDisplayFields")}
                        />
                      </FormFieldRow>
                    </SettingsSearchField>
                    <SettingsSearchField
                      labelKeys={["layers.secondaryDisplayFields"]}
                      fields={["searchSettings.secondaryDisplayFields"]}
                      searchTerm={settingsSearchTerm}
                      allValues={showSettingsSearchUi ? getValues() : undefined}
                    >
                      <FormFieldRow>
                        <TextFieldWithHelp
                          labelKey="layers.secondaryDisplayFields"
                          helpKey="layers.help.secondaryDisplayFields"
                          fullWidth
                          {...register("searchSettings.secondaryDisplayFields")}
                        />
                      </FormFieldRow>
                    </SettingsSearchField>
                    <SettingsSearchField
                      labelKeys={["layers.shortDisplayFields"]}
                      fields={["searchSettings.shortDisplayFields"]}
                      searchTerm={settingsSearchTerm}
                      allValues={showSettingsSearchUi ? getValues() : undefined}
                    >
                      <FormFieldRow>
                        <TextFieldWithHelp
                          labelKey="layers.shortDisplayFields"
                          helpKey="layers.help.shortDisplayFields"
                          fullWidth
                          {...register("searchSettings.shortDisplayFields")}
                        />
                      </FormFieldRow>
                    </SettingsSearchField>
                  </FormFieldGrid>
                </FormPanel>
              </SearchablePanel>
            )}

            {settingsVisibility.showSearchSettingsPanel && (
              <SearchablePanel
                panelTitleKeywords={settingsSearchLabels(
                  "layers.settings.searchSettings",
                )}
                keywords={[
                  ...settingsSearchLabels(
                    "layers.settings.searchSettings",
                    "layers.searchSettings.aliasDict",
                    "layers.searchSettings.searchFields",
                    "layers.searchSettings.outputFormat",
                    "layers.searchSettings.geometryField",
                  ),
                  "sök",
                  "search",
                  "fält",
                  "fields",
                  "geometri",
                  "geometry",
                  "format",
                ]}
                fields={[
                  "searchSettings.aliasDict",
                  "searchSettings.searchFields",
                  "searchSettings.outputFormat",
                  "searchSettings.geometryField",
                ]}
                allValues={showSettingsSearchUi ? getValues() : undefined}
                searchTerm={settingsSearchTerm}
              >
                <FormPanel title={t("layers.settings.searchSettings")}>
                  <FormFieldGrid>
                    <SettingsSearchField
                      labelKeys={["layers.searchSettings.aliasDict"]}
                      fields={["searchSettings.aliasDict"]}
                      synonyms={["attributmappning", "alias"]}
                      searchTerm={settingsSearchTerm}
                      allValues={showSettingsSearchUi ? getValues() : undefined}
                    >
                      <FormFieldRow fullWidth>
                        <TextFieldWithHelp
                          labelKey="layers.searchSettings.aliasDict"
                          helpKey="layers.help.aliasDict"
                          fullWidth
                          multiline
                          rows={3}
                          {...register("searchSettings.aliasDict")}
                        />
                      </FormFieldRow>
                    </SettingsSearchField>
                    <SettingsSearchField
                      labelKeys={["layers.searchSettings.searchFields"]}
                      fields={["searchSettings.searchFields"]}
                      searchTerm={settingsSearchTerm}
                      allValues={showSettingsSearchUi ? getValues() : undefined}
                    >
                      <FormFieldRow>
                        <Controller
                          name="searchSettings.searchFields"
                          control={control}
                          render={({ field }) => (
                            <AttributeMultiSelect
                              labelKey="layers.searchSettings.searchFields"
                              helpKey="layers.help.searchFields"
                              serviceUrl={service?.url ?? ""}
                              typeNames={infoboxTypeNames}
                              value={typeof field.value === "string" ? field.value : ""}
                              onChange={field.onChange}
                            />
                          )}
                        />
                      </FormFieldRow>
                    </SettingsSearchField>
                    <SettingsSearchField
                      labelKeys={["layers.searchSettings.outputFormat"]}
                      fields={["searchSettings.outputFormat"]}
                      searchTerm={settingsSearchTerm}
                      allValues={showSettingsSearchUi ? getValues() : undefined}
                    >
                      <FormFieldRow>
                        <Box>
                          <FieldLabelAbove
                            htmlFor="searchSettings-outputFormat"
                            label={t("layers.searchSettings.outputFormat")}
                            help={String(t("layers.help.searchOutputFormat"))}
                          />
                          <Controller
                            name="searchSettings.outputFormat"
                            control={control}
                            render={({ field }) => (
                              <TextField
                                id="searchSettings-outputFormat"
                                select
                                fullWidth
                                value={(field.value as string) ?? ""}
                                onChange={field.onChange}
                                onBlur={field.onBlur}
                                name={field.name}
                                inputRef={field.ref}
                              >
                                {searchOutputFormat.map((format) => (
                                  <MenuItem key={format} value={format}>
                                    {format}
                                  </MenuItem>
                                ))}
                                {typeof field.value === "string" &&
                                  field.value !== "" &&
                                  !searchOutputFormat.includes(field.value) && (
                                    <MenuItem value={field.value}>
                                      {field.value}
                                    </MenuItem>
                                  )}
                              </TextField>
                            )}
                          />
                        </Box>
                      </FormFieldRow>
                    </SettingsSearchField>
                    <SettingsSearchField
                      labelKeys={["layers.searchSettings.geometryField"]}
                      fields={["searchSettings.geometryField"]}
                      searchTerm={settingsSearchTerm}
                      allValues={showSettingsSearchUi ? getValues() : undefined}
                    >
                      <FormFieldRow>
                        <TextFieldWithHelp
                          labelKey="layers.searchSettings.geometryField"
                          helpKey="layers.help.geometryField"
                          fullWidth
                          {...register("searchSettings.geometryField")}
                        />
                      </FormFieldRow>
                    </SettingsSearchField>
                  </FormFieldGrid>
                </FormPanel>
              </SearchablePanel>
            )}
          </Box>

          <Box sx={{ display: showEditingTab ? "block" : "none" }}>
            <SearchablePanel
              panelTitleKeywords={settingsSearchLabels("layers.editing.tab")}
              keywords={[
                ...settingsSearchLabels(
                  "layers.editing.tab",
                  "layers.editing.wfstSection",
                  "layers.editing.uri",
                  "layers.editing.geometrySection",
                  "layers.editing.geometryTypes",
                  "layers.editing.editableFields",
                  "layers.searchSettings.geometryField",
                  "layers.editing.geometry.point",
                  "layers.editing.geometry.line",
                  "layers.editing.geometry.polygon",
                  "layers.editing.allowMultiGeometries",
                  "layers.editing.forceZ",
                ),
                "redigering",
                "editing",
                "geometri",
                "geometry",
                "fält",
                "fields",
                "punkt",
                "linje",
                "polygon",
              ]}
              fields={[
                "searchSettings.geometryField",
                "options.uri",
                "options.idField",
                "options.editPoint",
                "options.editLine",
                "options.editPolygon",
                "options.allowMultiGeometries",
                "options.forceZ",
              ]}
              allValues={showSettingsSearchUi ? getValues() : undefined}
              searchTerm={settingsSearchTerm}
            >
              {settingsVisibility.showEditingSettingsPanel &&
                service &&
                layer && (
                  <SettingsSearchField
                    labelKeys={[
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
                    ]}
                    fields={[
                      "searchSettings.geometryField",
                      "options.uri",
                      "options.idField",
                      "options.editPoint",
                      "options.editLine",
                      "options.editPolygon",
                      "options.allowMultiGeometries",
                      "options.forceZ",
                    ]}
                    synonyms={[
                      "redigering",
                      "editing",
                      "geometri",
                      "geometry",
                      "fält",
                      "fields",
                      "punkt",
                      "linje",
                      "polygon",
                    ]}
                    searchTerm={settingsSearchTerm}
                    allValues={showSettingsSearchUi ? getValues() : undefined}
                  >
                    <EditingLayerSettings
                      serviceUrl={service.url}
                      typeName={layer.selectedLayers?.[0] ?? ""}
                      geometryField={watchGeometryField ?? ""}
                      onGeometryFieldChange={(value) =>
                        setValue("searchSettings.geometryField", value, {
                          shouldDirty: true,
                        })
                      }
                      options={editingOptions}
                      onOptionsChange={(options) => {
                        Object.entries(options).forEach(([key, value]) => {
                          setValue(`options.${key}`, value, {
                            shouldDirty: true,
                          });
                        });
                      }}
                      savedEditableFields={editingEditableFields}
                      savedNonEditableFields={editingNonEditableFields}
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
                filteredLayers={filteredLayers}
                setSearchTerm={setSearchTerm}
                setSelectGridId={setSelectGridId}
                onSelectionChange={changeChosenLayers}
                searchTerm={searchTerm}
                selectGridId={selectGridId}
                selectedRowObjects={selectedRowObjects}
                onLayerClick={handleLayerClick}
                singleSelection={singleLayerChoice}
              />
            </Box>
          )}

        </FormContainer>
      </FormActionPanel>
      <LayerInfoClickModal
        open={openInfoClickModal}
        layerName={selectedInfoClickLayer}
        onClose={handleCloseModal}
        onSave={handleApplyLayerInfoClick}
        initialValues={(() => {
          // The form holds edits that are not saved yet, so reopen from it.
          const current =
            (getValues("infoClickSettings.options") as SublayersInfo | undefined) ??
            savedSublayersInfo;
          const row: Record<string, unknown> =
            current[selectedInfoClickLayer] ?? {};
          const text = (key: string) =>
            typeof row[key] === "string" ? row[key] : "";
          return {
            caption: text("caption"),
            legendUrl: text("legend"),
            legendIcon: text("legendIcon"),
            style: text("style"),
            hasLabelStyle: row.hasLabelStyle === true,
            infoclickIcon: text("infoclickIcon"),
            searchDisplayName: text("searchDisplayName"),
            secondaryLabelFields: text("secondaryLabelFields"),
            searchShortDisplayName: text("searchShortDisplayName"),
            searchUrl: text("searchUrl"),
            searchPropertyName: text("searchPropertyName"),
            searchOutputFormat: text("searchOutputFormat"),
            searchGeometryField: text("searchGeometryField"),
          };
        })()}
        serviceUrl={service?.url ?? ""}
        availableStyles={
          selectedInfoClickLayer && getCapStyles[selectedInfoClickLayer]
            ? getCapStyles[selectedInfoClickLayer]
            : []
        }
      />
      <DialogWrapper
        fullWidth
        open={isDeleteDialogOpen}
        title={t("layers.deleteLayerConfirmTitle")}
        onClose={handleCloseDeleteDialog}
        actions={
          <>
            <Button
              variant="text"
              onClick={handleCloseDeleteDialog}
              color="primary"
              disabled={isDeletingLayer}
            >
              {t("common.cancel")}
            </Button>
            <Button
              variant="contained"
              color="error"
              disabled={isDeletingLayer || !isDeleteConfirmNameMatching}
              onClick={() => {
                void handleConfirmDelete();
              }}
              startIcon={
                isDeletingLayer ? (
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
          {t("layers.deleteLayerConfirmMessage", {
            name: layer?.name ?? "",
          })}
        </Typography>
        <TextField
          fullWidth
          autoComplete="off"
          margin="normal"
          label={t("layers.deleteLayerTypeNameLabel")}
          helperText={t("layers.deleteLayerTypeNameHelper", {
            name: layer?.name ?? "",
          })}
          value={deleteConfirmName}
          onChange={(e) => setDeleteConfirmName(e.target.value)}
          disabled={isDeletingLayer}
        />
      </DialogWrapper>
      <UnsavedChangesGuard
        when={
          !isDeletingLayer &&
          !isLayerDeleted &&
          (isDirty || selectedLayersDirty)
        }
      />
    </Page>
  );
}
