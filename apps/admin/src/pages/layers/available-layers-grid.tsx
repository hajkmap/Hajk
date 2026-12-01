import { memo, useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
import {
  Paper,
  Typography,
  TextField,
  Tooltip,
  Box,
  Button,
} from "@mui/material";
import {
  DataGrid,
  GRID_CHECKBOX_SELECTION_COL_DEF,
  GridColDef,
  GridRenderCellParams,
  GridRowSelectionModel,
  GridValidRowModel,
} from "@mui/x-data-grid";
import useAppStateStore from "../../store/use-app-state-store";
import { cellTooltipSlotProps } from "../../components/cell-tooltip";
import SlowServiceNotice from "../../components/slow-service-notice";
import { GRID_SWEDISH_LOCALE_TEXT } from "../../i18n/translations/datagrid/sv";
import { useTranslation } from "react-i18next";
import SearchIcon from "@mui/icons-material/Search";
import DataGridBadgeButton from "./components/data-grid-badge";
import GridRowRadio from "./components/grid-row-radio";
import {
  emptyIncludeSelectionModel,
  includeSelectionModel,
} from "./row-selection-model";

function AvailableLayersGrid({
  isLoading,
  isError,
  isSlow = false,
  onRetry,
  getCapLayers,
  selectedLayers,
  filteredLayers,
  setSelectGridId,
  onSelectionChange,
  selectGridId,
  selectedRowObjects,
  singleSelection = false,
}: {
  isLoading: boolean;
  isError?: boolean;
  /** The service has been slow to answer, and its answer is still awaited. */
  isSlow?: boolean;
  onRetry?: () => void;
  getCapLayers: string[];
  selectedLayers: string[];
  filteredLayers: GridValidRowModel[];
  setSelectGridId: (ids: GridRowSelectionModel) => void;
  onSelectionChange?: (ids: GridRowSelectionModel) => void;
  selectGridId?: GridRowSelectionModel;
  selectedRowObjects?: string[];
  /** One layer at most: ticking one unticks the other. */
  singleSelection?: boolean;
}) {
  const themeMode = useAppStateStore((state) => state.themeMode);
  const language = useAppStateStore((state) => state.language);
  const isDarkMode = themeMode === "dark";
  const { t } = useTranslation();
  const [searchTerm, setSearchTerm] = useState("");
  // The grid follows this, so a keystroke updates the field and not the rows.
  const deferredSearch = useDeferredValue(searchTerm);

  const visibleLayers = useMemo(
    () => rowsMatchingSearch(filteredLayers, deferredSearch),
    [filteredLayers, deferredSearch],
  );

  const columns: GridColDef[] = useMemo(
    () => [
    {
      field: "layer",
      headerName: t("common.layerName"),
      flex: 1,
      renderCell: (params: GridRenderCellParams) => (
        <Tooltip
          title={params.value as string}
          enterDelay={500}
          enterNextDelay={500}
          slotProps={cellTooltipSlotProps}
        >
          <Box
            sx={{
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
              width: "100%",
            }}
          >
            {params.value as string}
          </Box>
        </Tooltip>
      ),
    },
    { field: "infoClick", headerName: t("common.infoclick"), flex: 0.3 },
    { field: "publications", headerName: t("common.publications"), flex: 0.5 },
  ],
    [t],
  );
  // With one layer to choose, its column has radio buttons and no "all".
  const gridColumns = useMemo(
    () =>
      singleSelection
        ? [
            { ...GRID_CHECKBOX_SELECTION_COL_DEF, renderHeader: () => null },
            ...columns,
          ]
        : columns,
    [columns, singleSelection],
  );
  const rowSlots = useMemo(
    () => (singleSelection ? { rowCheckbox: GridRowRadio } : undefined),
    [singleSelection],
  );
  const handleSelectionChange = useCallback(
    (ids: GridRowSelectionModel) => {
      if (onSelectionChange) {
        onSelectionChange(ids);
      } else {
        setSelectGridId(ids);
      }
    },
    [onSelectionChange, setSelectGridId],
  );

  // Until a choice is made here the saved one shows.
  useEffect(() => {
    if (selectGridId !== undefined) return;
    const savedIds = filteredLayers
      .filter((layer) => selectedLayers.includes(layer?.layer as string))
      .map((layer: GridValidRowModel) => layer.id as string)
      // The grid takes one in single mode.
      .slice(0, singleSelection ? 1 : undefined);
    if (savedIds.length > 0) setSelectGridId(includeSelectionModel(savedIds));
  }, [
    selectGridId,
    selectedLayers,
    filteredLayers,
    singleSelection,
    setSelectGridId,
  ]);

  const preSelectedLayers =
    selectedRowObjects?.filter((item) => !selectedLayers.includes(item)) ?? [];

  const removedSelectedLayers =
    selectedRowObjects?.filter((item) => selectedLayers.includes(item)) ?? [];

  const isEmpty = !isLoading && !isError && getCapLayers.length === 0;

  return (
    <Paper
      sx={{
        width: "100%",
        p: 2,
        mb: 3,
        backgroundColor: isDarkMode ? "#121212" : "#efefef",
      }}
    >
      <Typography variant="h6" sx={{ mt: -0.5, mb: 1.5 }}>
        {t("layers.availableLayers")}
      </Typography>

      {isSlow ? (
        <SlowServiceNotice />
      ) : isError ? (
        <Box sx={{ textAlign: "center", py: 4 }}>
          <Typography color="error" sx={{ mb: 2 }}>
            {t("layers.errorLoadingCapabilities")}
          </Typography>
          {onRetry && (
            <Button variant="outlined" onClick={onRetry}>
              {t("common.retry")}
            </Button>
          )}
        </Box>
      ) : isEmpty ? (
        <Typography
          sx={{ textAlign: "center", mt: 1, py: 4 }}
          color="text.secondary"
        >
          {t("services.error.layers")}
        </Typography>
      ) : (
        <>
          <TextField
            sx={{
              mb: 3,
              mt: 1,
              width: "100%",
              maxWidth: "400px",
              backgroundColor: isDarkMode ? "#3b3b3b" : "#fbfbfb",
            }}
            label={t("layers.searchTitle")}
            variant="outlined"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            slotProps={{
              input: {
                endAdornment: <SearchIcon />,
              },
            }}
          />
          {(selectedLayers.length !== 0 || preSelectedLayers.length !== 0) &&
            !isLoading && (
              <DataGridBadgeButton
                selectedLayers={selectedLayers}
                preSelectedLayers={preSelectedLayers}
                removedSelectedLayers={removedSelectedLayers}
                isDarkMode={isDarkMode}
              />
            )}
          <LayerRows
            rows={visibleLayers}
            columns={gridColumns}
            isDarkMode={isDarkMode}
            loading={isLoading}
            localeText={
              language === "sv" ? GRID_SWEDISH_LOCALE_TEXT : undefined
            }
            rowSelectionModel={selectGridId ?? EMPTY_SELECTION}
            onRowSelectionModelChange={handleSelectionChange}
            singleSelection={singleSelection}
            slots={rowSlots}
          />
        </>
      )}
    </Paper>
  );
}

const GRID_INITIAL_STATE = {
  pagination: { paginationModel: { pageSize: 10 } },
};
const GRID_PAGE_SIZES = [10, 25, 50, 100];
const EMPTY_SELECTION = emptyIncludeSelectionModel();

/** Selected names stay listed; the rest have to match the search text. */
function rowsMatchingSearch(layers: GridValidRowModel[], term: string) {
  const needle = term.trim().toLowerCase();
  if (!needle) return layers;
  const matches = (name: unknown) =>
    String(name ?? "").toLowerCase().includes(needle);
  return layers
    .filter((layer) => layer.selected || matches(layer.layer))
    .sort((a, b) => {
      const aMatches = matches(a.layer);
      const bMatches = matches(b.layer);
      if (aMatches === bMatches) return 0;
      return aMatches ? -1 : 1;
    });
}

const LayerRows = memo(function LayerRows({
  rows,
  columns,
  isDarkMode,
  loading,
  localeText,
  rowSelectionModel,
  onRowSelectionModelChange,
  singleSelection,
  slots,
}: {
  rows: GridValidRowModel[];
  columns: GridColDef[];
  isDarkMode: boolean;
  loading: boolean;
  localeText: typeof GRID_SWEDISH_LOCALE_TEXT | undefined;
  rowSelectionModel: GridRowSelectionModel;
  onRowSelectionModelChange: (ids: GridRowSelectionModel) => void;
  singleSelection: boolean;
  slots: { rowCheckbox: typeof GridRowRadio } | undefined;
}) {
  return (
    <DataGrid
      sx={{
        maxWidth: "100%",
        mb: 2,
        mt: 1,
        height: 400,
        backgroundColor: isDarkMode ? "#3b3b3b" : "#fbfbfb",
      }}
      rows={rows}
      columns={columns}
      initialState={GRID_INITIAL_STATE}
      slotProps={{
        loadingOverlay: {
          variant: "skeleton",
          noRowsVariant: "skeleton",
        },
      }}
      hideFooter={rows.length <= 10}
      pageSizeOptions={GRID_PAGE_SIZES}
      pagination
      loading={loading}
      localeText={localeText}
      disableRowSelectionExcludeModel
      rowSelectionModel={rowSelectionModel}
      onRowSelectionModelChange={onRowSelectionModelChange}
      checkboxSelection
      disableMultipleRowSelection={singleSelection}
      slots={slots}
      disableRowSelectionOnClick
    />
  );
});

export default AvailableLayersGrid;
