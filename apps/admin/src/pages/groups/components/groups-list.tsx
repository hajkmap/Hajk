import { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router";
import Grid from "@mui/material/Grid";
import {
  Autocomplete,
  Alert,
  Box,
  Button,
  CircularProgress,
  TextField,
  useTheme,
  FormControl,
  FormHelperText,
  IconButton,
  InputLabel,
  Menu,
  Select,
  MenuItem,
  Chip,
  Typography,
} from "@mui/material";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlined";
import { Trans, useTranslation } from "react-i18next";
import type { GridRenderCellParams } from "@mui/x-data-grid";
import Page from "../../../layouts/root/components/page";
import {
  useGroups,
  Group,
  useCreateGroup,
  useDeleteGroup,
  GroupCreateInput,
  GroupType,
} from "../../../api/groups";
import { useLayers } from "../../../api/layers";
import type { Layer } from "../../../api/layers";
import DialogWrapper from "../../../components/flexible-dialog";
import CreateButton from "../../../components/create-button";
import { useCreateDialogRequest } from "../../../hooks/use-create-dialog-request";
import {
  ListFilterField,
  ListFilterRow,
  ListFilterSearch,
  ListSearchField,
} from "../../../components/form-components/list-filter-row";
import AvailabilityChip from "../../../components/availability/availability-chip";
import {
  isAvailableNow,
  type AvailabilityFilter,
} from "../../../lib/availability";
import { SquareSpinnerComponent } from "../../../components/progress/square-progress";
import { useForm, Controller, useWatch } from "react-hook-form";
import { toast } from "react-toastify";
import StyledDataGrid from "../../../components/data-grid";
import {
  getCreateGroupErrorMessage,
  getDeleteGroupErrorMessage,
} from "../utils/group-errors";
import {
  GroupCompositionIconsCell,
} from "../../../components/group-composition-summary";
import {
  LayerTreeItemTooltip,
  useGroupContents,
  useItemDetails,
} from "../../../components/layer-tree-editor";

interface GroupCreateForm {
  name: string;
  internalName?: string;
  type: GroupType | "";
  layerIds: string[];
}

interface GroupsListProps {
  filterGroups: (groups: Group[]) => Group[];
  showCreateButton?: boolean;
  pageTitleKey: string;
  baseRoute: string;
}

/**
 * Whether users go without the group now. Only a layer group reaches them, in
 * the maps' layer trees, so only a layer group can be unavailable.
 */
function isUnavailableNow(group: Group): boolean {
  return group.type === GroupType.LAYER && !isAvailableNow(group.options);
}

export default function GroupsList({
  filterGroups,
  showCreateButton = true,
  pageTitleKey,
  baseRoute,
}: GroupsListProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: groups, isLoading } = useGroups();
  const { data: layers = [] } = useLayers();
  const getDetails = useItemDetails();
  const getContents = useGroupContents();
  const { mutateAsync: createGroup, isPending: isCreatingGroup } =
    useCreateGroup();
  const { mutateAsync: removeGroup, isPending: isDeletingGroup } =
    useDeleteGroup();
  const { palette } = useTheme();

  const [searchTerm, setSearchTerm] = useState<string>("");
  const [availabilityFilter, setAvailabilityFilter] =
    useState<AvailabilityFilter>("");
  const createDialogRequested = useCreateDialogRequest();
  const [open, setOpen] = useState<boolean>(createDialogRequested);
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [deleteConfirmName, setDeleteConfirmName] = useState("");
  const actionsMenuOpen = Boolean(anchorEl);
  const selectedGroup = useMemo(
    () => groups?.find((group) => group.id === selectedGroupId),
    [groups, selectedGroupId],
  );

  const handleClickOpen = () => {
    setOpen(true);
  };
  const handleClose = () => {
    setOpen(false);
  };

  const handleOpenActionsMenu = (
    event: React.MouseEvent<HTMLElement>,
    groupId: string,
  ) => {
    if (isDeletingGroup) return;
    event.stopPropagation();
    setAnchorEl(event.currentTarget);
    setSelectedGroupId(groupId);
  };

  const handleCloseActionsMenu = () => {
    setAnchorEl(null);
  };

  const handleOpenDeleteDialog = () => {
    handleCloseActionsMenu();
    setDeleteConfirmName("");
    setIsDeleteDialogOpen(true);
  };

  const handleCloseDeleteDialog = () => {
    if (isDeletingGroup) return;
    setIsDeleteDialogOpen(false);
    setSelectedGroupId(null);
    setDeleteConfirmName("");
  };

  const isDeleteConfirmNameMatching =
    Boolean(selectedGroup?.name) && deleteConfirmName === selectedGroup?.name;

  const handleConfirmDelete = async () => {
    if (!selectedGroupId || !selectedGroup || !isDeleteConfirmNameMatching) {
      return;
    }

    try {
      await removeGroup(selectedGroupId);
      toast.success(
        t("groups.deleteGroupSuccess", { name: selectedGroup.name }),
        {
          position: "bottom-left",
          theme: palette.mode,
          hideProgressBar: true,
        },
      );
      handleCloseDeleteDialog();
    } catch (error) {
      console.error("Failed to delete group:", error);
      toast.error(getDeleteGroupErrorMessage(error, t, selectedGroup.name), {
        position: "bottom-left",
        theme: palette.mode,
        hideProgressBar: true,
      });
    }
  };

  const filteredGroups = useMemo(() => {
    if (!groups) return [];

    // First apply the specific filter for this page type
    const typeFilteredGroups = filterGroups(groups);

    // Then apply search filter
    const searchFilter = (group: Group) => {
      const combinedText = `${group.name} ${group.internalName ?? ""} ${
        group.type
      }`.toLowerCase();
      return combinedText.includes(searchTerm.toLowerCase());
    };

    const availabilityMatches = (group: Group) =>
      !availabilityFilter ||
      isUnavailableNow(group) === (availabilityFilter === "unavailable");

    return typeFilteredGroups.filter(
      (group) => searchFilter(group) && availabilityMatches(group),
    );
  }, [groups, searchTerm, availabilityFilter, filterGroups]);

  const defaultValues: GroupCreateForm = {
    name: "",
    internalName: "",
    type: "",
    layerIds: [],
  };

  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors },
    reset,
  } = useForm<GroupCreateForm>({
    defaultValues,
    mode: "onChange",
    reValidateMode: "onChange",
  });

  const watchGroupType = useWatch({ control, name: "type" });

  useEffect(() => {
    setValue("layerIds", []);
  }, [setValue, watchGroupType]);

  const availableLayerOptions = useMemo(() => {
    if (!watchGroupType) return [];
    const allowedKind =
      watchGroupType === GroupType.SEARCH ? "search" : "display";
    return layers
      .filter((layer) => layer.layerKind === allowedKind)
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [layers, watchGroupType]);

  const handleGroupSubmit = async (groupData: GroupCreateForm) => {
    try {
      const payload: GroupCreateInput = {
        name: groupData.name,
        internalName: groupData.internalName,
        type: groupData.type as GroupType,
        layers: groupData.layerIds.map((layerId) => ({ layerId })),
      };
      const response = await createGroup(payload);
      toast.success(t("groups.createGroupSuccess", { name: response.name }), {
        position: "bottom-left",
        theme: palette.mode,
        hideProgressBar: true,
      });
      void navigate(`${baseRoute}/${response.id}`);
      reset();
      handleClose();
    } catch (error) {
      console.error("Failed to submit group:", error);
      toast.error(getCreateGroupErrorMessage(error, t), {
        position: "bottom-left",
        theme: palette.mode,
        hideProgressBar: true,
      });
    }
  };

  const onSubmit = (data: GroupCreateForm) => {
    void handleGroupSubmit(data);
  };

  return (
    <Page
      title={t(pageTitleKey)}
      actionButtons={
        showCreateButton ? (
          <CreateButton onClick={handleClickOpen} label={t("groups.create")} />
        ) : undefined
      }
    >
      <DialogWrapper
        fullWidth
        open={open}
        title={t("groups.dialog.title")}
        onClose={handleClose}
        onSubmit={(e) => {
          e.preventDefault();
          void handleSubmit(onSubmit)(e);
        }}
        actions={
          <>
            <Button variant="text" onClick={handleClose} color="primary">
              {t("common.dialog.closeBtn")}
            </Button>
            <Button
              type="submit"
              color="primary"
              variant="contained"
              disabled={isCreatingGroup}
            >
              {t("common.dialog.saveBtn")}
            </Button>
          </>
        }
      >
        <Grid container spacing={2}>
          <Grid size={12}>
            <TextField
              label={t("common.name")}
              fullWidth
              {...register("name", {
                required: `${t("common.required")}`,
              })}
              error={!!errors.name}
              helperText={errors.name?.message}
            />
          </Grid>
          <Grid size={12}>
            <TextField
              label={t("groups.internalName")}
              fullWidth
              {...register("internalName")}
            />
          </Grid>
          <Grid size={12}>
            <FormControl fullWidth error={!!errors.type}>
              <InputLabel id="type-label">{t("groups.type")}</InputLabel>
              <Controller
                name="type"
                control={control}
                rules={{ required: `${t("common.required")}` }}
                render={({ field }) => (
                  <>
                    <Select
                      labelId="type-label"
                      label={t("groups.type")}
                      error={!!errors.type}
                      {...field}
                    >
                      {Object.keys(GroupType).map((key) => {
                        const value = GroupType[key as keyof typeof GroupType];
                        return (
                          <MenuItem key={key} value={value}>
                            {t(`groupType.${key}`)}
                          </MenuItem>
                        );
                      })}
                    </Select>
                    <FormHelperText error={!!errors.type}>
                      {errors.type?.message}
                    </FormHelperText>
                  </>
                )}
              />
            </FormControl>
          </Grid>
          <Grid size={12}>
            <Controller
              name="layerIds"
              control={control}
              render={({ field }) => {
                const selectedLayers = availableLayerOptions.filter((layer) =>
                  field.value.includes(layer.id),
                );
                return (
                  <Autocomplete<Layer, true, false, false>
                    multiple
                    disabled={!watchGroupType}
                    options={availableLayerOptions}
                    value={selectedLayers}
                    getOptionLabel={(option) => option.name}
                    isOptionEqualToValue={(option, value) =>
                      option.id === value.id
                    }
                    onChange={(_, value) =>
                      field.onChange(value.map((layer) => layer.id))
                    }
                    renderValue={(value, getItemProps) =>
                      value.map((option, index) => (
                        <Chip
                          label={option.name}
                          {...getItemProps({ index })}
                          key={option.id}
                        />
                      ))
                    }
                    renderInput={(params) => (
                      <TextField
                        {...params}
                        label={t("groups.layers")}
                        helperText={t("groups.layersHelp")}
                      />
                    )}
                    noOptionsText={t("common.noLayersAvailable")}
                  />
                );
              }}
            />
          </Grid>
        </Grid>
      </DialogWrapper>
      {isLoading ? (
        <SquareSpinnerComponent />
      ) : (
        <>
          <ListFilterRow>
            <ListFilterSearch>
              <ListSearchField
                label={t("groups.search")}
                onSearch={setSearchTerm}
              />
            </ListFilterSearch>
            <ListFilterField>
              <FormControl fullWidth variant="outlined">
                <InputLabel id="groups-availability-filter-label">
                  {t("groups.availability")}
                </InputLabel>
                <Select
                  labelId="groups-availability-filter-label"
                  label={t("groups.availability")}
                  value={availabilityFilter}
                  onChange={(e) => setAvailabilityFilter(e.target.value)}
                >
                  <MenuItem value="">{t("common.all")}</MenuItem>
                  <MenuItem value="available">
                    {t("availability.filter.available")}
                  </MenuItem>
                  <MenuItem value="unavailable">
                    {t("availability.filter.unavailable")}
                  </MenuItem>
                </Select>
              </FormControl>
            </ListFilterField>
          </ListFilterRow>

          <Grid size={12}>
            <StyledDataGrid<Group>
              storageKey="groups"
              customSx={{
                height: "calc(100vh - 320px)",
                minHeight: 420,
                "& .MuiDataGrid-cell": {
                  display: "flex",
                  alignItems: "center",
                },
              }}
              onRowClick={({ row }) => {
                const id: string = row.id;
                if (id) {
                  void navigate(`${baseRoute}/${id}`);
                }
              }}
              rows={filteredGroups}
              columns={[
                {
                  field: "name",
                  headerName: t("common.name"),
                  flex: 1,
                  minWidth: 300,
                  // Point at a group to see where it belongs.
                  renderCell: (params: GridRenderCellParams<Group>) => (
                    <Box
                      sx={{
                        display: "flex",
                        alignItems: "center",
                        gap: 1,
                        minWidth: 0,
                      }}
                    >
                      <LayerTreeItemTooltip
                        name={params.row.name}
                        details={getDetails("group", params.row.id)}
                      >
                        <Typography variant="body2" noWrap>
                          {params.row.name}
                        </Typography>
                      </LayerTreeItemTooltip>
                      {params.row.type === GroupType.LAYER ? (
                        <AvailabilityChip options={params.row.options} />
                      ) : null}
                    </Box>
                  ),
                },
                {
                  field: "type",
                  headerName: t("groups.type"),
                  width: 150,
                  valueFormatter: (value: GroupType) => {
                    const key = Object.keys(GroupType).find(
                      (enumKey) =>
                        GroupType[enumKey as keyof typeof GroupType] === value,
                    );
                    return key ? t(`groupType.${key}`) : value;
                  },
                },
                {
                  field: "composition",
                  headerName: t("groups.layers"),
                  width: 120,
                  sortable: false,
                  filterable: false,
                  align: "left",
                  headerAlign: "left",
                  // Counted from the groups' trees, which the layer tree editor
                  // saves to.
                  renderCell: (params: GridRenderCellParams<Group>) => {
                    const contents = getContents(params.row.id);
                    return (
                      <GroupCompositionIconsCell
                        layerCount={contents.layers}
                        nestedGroupCount={contents.groups}
                      />
                    );
                  },
                },
                {
                  field: "internalName",
                  headerName: t("groups.internalName"),
                  flex: 0.5,
                  minWidth: 120,
                },
                {
                  field: "lastSavedDate",
                  width: 160,
                  headerName: t("common.lastSaved"),
                  valueFormatter: (value: string) =>
                    value ? new Date(value).toLocaleDateString("sv-SE") : "–",
                },
                {
                  field: "actions",
                  headerName: "",
                  width: 60,
                  align: "center",
                  sortable: false,
                  filterable: false,
                  disableColumnMenu: true,
                  renderCell: (params: GridRenderCellParams<Group>) => (
                    <IconButton
                      aria-label={t("common.actions")}
                      size="small"
                      disabled={isDeletingGroup}
                      onClick={(event) =>
                        handleOpenActionsMenu(event, params.row.id)
                      }
                    >
                      <MoreVertIcon fontSize="small" />
                    </IconButton>
                  ),
                },
              ]}
            />
            <Menu
              anchorEl={anchorEl}
              open={actionsMenuOpen}
              onClose={handleCloseActionsMenu}
              onClick={(event) => event.stopPropagation()}
            >
              <MenuItem
                onClick={handleOpenDeleteDialog}
                data-group-id={selectedGroupId ?? ""}
                disabled={isDeletingGroup}
              >
                {t("common.delete")}
              </MenuItem>
            </Menu>
            <DialogWrapper
              fullWidth
              open={isDeleteDialogOpen}
              title={t("groups.deleteGroupConfirmTitle")}
              onClose={handleCloseDeleteDialog}
              actions={
                <>
                  <Button
                    variant="text"
                    onClick={handleCloseDeleteDialog}
                    color="primary"
                    disabled={isDeletingGroup}
                  >
                    {t("common.cancel")}
                  </Button>
                  <Button
                    variant="contained"
                    color="error"
                    disabled={isDeletingGroup || !isDeleteConfirmNameMatching}
                    onClick={() => {
                      void handleConfirmDelete();
                    }}
                    startIcon={
                      isDeletingGroup ? (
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
                  i18nKey="groups.deleteGroupConfirmMessage"
                  values={{ name: selectedGroup?.name ?? "" }}
                  components={{ strong: <strong /> }}
                />
              </Typography>
              <Alert severity="warning" sx={{ mt: 2 }}>
                {t("groups.deleteGroupWarning")}
              </Alert>
              <TextField
                fullWidth
                autoComplete="off"
                margin="normal"
                label={t("groups.deleteGroupTypeNameLabel")}
                helperText={
                  <Trans
                    i18nKey="groups.deleteGroupTypeNameHelper"
                    values={{ name: selectedGroup?.name ?? "" }}
                    components={{ strong: <strong /> }}
                  />
                }
                value={deleteConfirmName}
                onChange={(e) => setDeleteConfirmName(e.target.value)}
                disabled={isDeletingGroup}
              />
            </DialogWrapper>
          </Grid>
        </>
      )}
    </Page>
  );
}
