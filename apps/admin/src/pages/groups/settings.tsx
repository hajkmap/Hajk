import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router";
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  FormControlLabel,
  MenuItem,
  TextField,
  Typography,
  useTheme,
} from "@mui/material";
import { Controller, FieldValues, useForm, useWatch } from "react-hook-form";
import { Trans, useTranslation } from "react-i18next";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlined";
import Page from "../../layouts/root/components/page";
import { GroupType, GroupUpdateInput } from "../../api/groups";
import type { Group } from "../../api/groups";
import FormActionPanel from "../../components/form-action-panel";
import {
  useDeleteGroup,
  useGroupById,
  useMapsByGroupId,
} from "../../api/groups";
import { useRoles } from "../../api/users";
import type { Role } from "../../api/users";
import type { Map } from "../../api/maps";
import { SquareSpinnerComponent } from "../../components/progress/square-progress";
import { HttpError } from "../../lib/http-error";
import { useUpdateGroup } from "../../api/groups";
import { usePresence } from "../../api/presence";
import { toast } from "react-toastify";
import DialogWrapper from "../../components/flexible-dialog";
import FormContainer from "../../components/form-components/form-container";
import FormPanel from "../../components/form-components/form-panel";
import UsedInMapsPanel from "../../components/used-in-maps-panel";
import FormFieldGrid, {
  FormFieldRow,
} from "../../components/form-components/form-field-grid";
import {
  FieldLabelAbove,
  InlineLabelWithHelp,
  SelectWithHelp,
  TextFieldWithHelp,
} from "../../components/form-components/field-label-with-help";
import AvailabilityStatus from "../../components/availability/availability-status";
import VisibleForGroupsField from "../../components/availability/visible-for-groups-field";
import {
  availabilityOf,
  fromDateTimeLocal,
  hasValidPeriod,
  toDateTimeLocal,
} from "../../lib/availability";
import {
  getDeleteGroupErrorMessage,
  getUpdateGroupErrorMessage,
  applyGroupFormValidationErrors,
} from "./utils/group-errors";
import UnsavedChangesGuard from "../../components/unsaved-changes-guard";
import { UndoProvider } from "../../components/undo/undo-context";
import { useUndoStack } from "../../components/undo/use-undo-stack";
import { useFormHistory } from "../../components/undo/use-form-history";
import { isSavedHere } from "../../api/saved-here";
import LayerTreeEditor, {
  isLayerTreeDraftFor,
  toLayerTreeShadow,
  useSaveLayerTree,
  type LayerTreeDraft,
} from "../../components/layer-tree-editor";

const EMPTY_MAPS: Map[] = [];
const EMPTY_ROLES: Role[] = [];

/** The form's values for the group as saved. */
function formValuesOf(group: Group): FieldValues {
  return {
    name: group.name ?? "",
    internalName: group.internalName ?? "",
    type: group.type ?? GroupType.LAYER,
    locked: group.locked ?? false,
    roleIds: group.restrictedToRoles?.map((role) => role.roleId) ?? [],
    visibleForGroups: group.visibleForGroups ?? [],
    options: {
      visible: group.options?.visible !== "false",
      visibleFrom: toDateTimeLocal(group.options?.visibleFrom),
      visibleUntil: toDateTimeLocal(group.options?.visibleUntil),
    },
  };
}

function GroupSettings() {
  const formRef = useRef<HTMLFormElement | null>(null);
  const { t } = useTranslation();
  const { groupId } = useParams<{ groupId: string }>();
  const navigate = useNavigate();
  const { mutateAsync: updateGroup, status: updateStatus } = useUpdateGroup();
  const { mutateAsync: deleteGroup, isPending: isDeletingGroup } =
    useDeleteGroup();
  const { data: group, isLoading, isError } = useGroupById(groupId ?? "");
  const { data: mapsData, isLoading: isLoadingMaps } = useMapsByGroupId(
    groupId ?? "",
  );
  const { data: rolesData, isLoading: isLoadingRoles } = useRoles();
  const maps = mapsData ?? EMPTY_MAPS;
  const roles = rolesData ?? EMPTY_ROLES;
  const { palette } = useTheme();
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [deleteConfirmName, setDeleteConfirmName] = useState("");
  const [layerTreeDraft, setLayerTreeDraft] = useState<LayerTreeDraft | null>(
    null,
  );
  const { save: saveLayerTree, isSaving: isSavingLayerTree } =
    useSaveLayerTree();
  const layerTreeDirty = isLayerTreeDraftFor(layerTreeDraft, "group", groupId);

  const form = useForm<FieldValues>({
    mode: "onChange",
    reValidateMode: "onChange",
  });
  const {
    register,
    handleSubmit,
    control,
    reset,
    setError,
    clearErrors,
    formState: { errors, isDirty },
  } = form;

  // The group's fields and its layer tree share the page's undo stack.
  const history = useUndoStack({
    itemKey: groupId,
    disabled: isSavingLayerTree || updateStatus === "pending",
  });
  useFormHistory(form, history, {
    savedAt: group?.lastSavedDate,
    savedHere: (at) => isSavedHere(`group:${groupId}`, at),
  });

  // Told to the other tabs on this group, and shown in the tree.
  const presenceResource = groupId
    ? { type: "group" as const, id: groupId }
    : null;
  const presenceShadow = useMemo(
    () =>
      layerTreeDirty && layerTreeDraft
        ? toLayerTreeShadow(layerTreeDraft)
        : null,
    [layerTreeDirty, layerTreeDraft],
  );
  const { data: presence } = usePresence(presenceResource, presenceShadow);

  const watchedRoleIds = useWatch({ control, name: "roleIds" }) as
    | string[]
    | undefined;
  const selectedRoleIds =
    watchedRoleIds ??
    group?.restrictedToRoles?.map((role) => role.roleId) ??
    [];
  const isDeleteConfirmNameMatching =
    Boolean(group?.name) && deleteConfirmName === group?.name;

  useEffect(() => {
    if (!group) return;

    reset(formValuesOf(group), { keepDirty: false });
    clearErrors();
  }, [group, reset, clearErrors]);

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

  /** Saves the layer tree when it has changes; tells why when it can't. */
  const saveLayerTreeIfDirty = async () => {
    if (!layerTreeDirty || !layerTreeDraft) return true;
    try {
      await saveLayerTree(layerTreeDraft);
      setLayerTreeDraft(null);
      return true;
    } catch (error) {
      toast.error(
        `${t("layerTree.saveFailed")}: ${error instanceof Error ? error.message : ""}`,
        {
          position: "bottom-left",
          theme: palette.mode,
          hideProgressBar: true,
        },
      );
      return false;
    }
  };

  // One save button for the page: the form saves the layer tree after the
  // group's fields, and without field changes only the tree is saved.
  const handleExternalSubmit = async () => {
    if (isDirty) {
      formRef.current?.requestSubmit();
    } else if (await saveLayerTreeIfDirty()) {
      toast.success(t("groups.updateGroupSuccess", { name: group?.name }), {
        position: "bottom-left",
        theme: palette.mode,
        hideProgressBar: true,
      });
    }
  };

  const handleUpdateGroup = async (
    groupData: GroupUpdateInput,
    roleIds: string[] = selectedRoleIds,
  ) => {
    if (!availabilityPeriodValid) return;
    try {
      const groupIdValue = group?.id ?? "";
      const metadataPayload: GroupUpdateInput = {
        name: groupData.name?.trim(),
        internalName: groupData.internalName?.trim(),
        type: groupData.type,
        locked: groupData.locked ?? false,
        visibleForGroups: groupData.visibleForGroups,
        options: {
          ...group?.options,
          // Only an unticked box makes the group unavailable.
          visible: groupData.options?.visible === false ? "false" : "true",
          visibleFrom: fromDateTimeLocal(groupData.options?.visibleFrom),
          visibleUntil: fromDateTimeLocal(groupData.options?.visibleUntil),
        },
        restrictedToRoles: roleIds.map((roleId) => ({ roleId })),
      };
      const updatedGroup = await updateGroup({
        groupId: groupIdValue,
        data: metadataPayload,
      });
      toast.success(t("groups.updateGroupSuccess", { name: groupData.name }), {
        position: "bottom-left",
        theme: palette.mode,
        hideProgressBar: true,
      });
      reset(formValuesOf(updatedGroup), { keepDirty: false });
      await saveLayerTreeIfDirty();
    } catch (error) {
      console.error("Failed to update group:", error);
      applyGroupFormValidationErrors(error, setError);
      toast.error(getUpdateGroupErrorMessage(error, t, group?.name), {
        position: "bottom-left",
        theme: palette.mode,
        hideProgressBar: true,
      });
    }
  };

  const handleDeleteClick = () => {
    if (isDeletingGroup) return;
    setDeleteConfirmName("");
    setIsDeleteDialogOpen(true);
  };

  const handleCloseDeleteDialog = () => {
    if (isDeletingGroup) return;
    setIsDeleteDialogOpen(false);
    setDeleteConfirmName("");
  };

  const handleDeleteGroup = async () => {
    if (!group?.id || !isDeleteConfirmNameMatching) return;

    try {
      await deleteGroup(group.id);
      toast.success(t("groups.deleteGroupSuccess", { name: group.name }), {
        position: "bottom-left",
        theme: palette.mode,
        hideProgressBar: true,
      });
      handleCloseDeleteDialog();
      void navigate("/groups");
    } catch (error) {
      console.error("Deletion failed:", error);
      toast.error(getDeleteGroupErrorMessage(error, t, group.name), {
        position: "bottom-left",
        theme: palette.mode,
        hideProgressBar: true,
      });
    }
  };

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void handleSubmit((data: FieldValues) => {
      const payload: GroupUpdateInput = {
        name: data.name as string | undefined,
        internalName: data.internalName as string | undefined,
        type: data.type as GroupType | undefined,
        locked: (data.locked as boolean | undefined) ?? false,
        visibleForGroups: data.visibleForGroups as string[] | undefined,
        options: data.options as Record<string, unknown> | undefined,
      };
      const roleIds = Array.isArray(data.roleIds)
        ? (data.roleIds as string[])
        : [];
      void handleUpdateGroup(payload, roleIds);
    })(e);
  };

  if (isLoading) {
    return <SquareSpinnerComponent />;
  }
  if (!group) {
    throw new HttpError(404, "Group not found");
  }
  if (isError) return <div>Error fetching group details.</div>;

  return (
    <Page
      title={
        group?.name
          ? `${t("common.settings")} - ${group.name}`
          : t("common.settings")
      }
    >
      <FormActionPanel
        cancelTo={"/groups"}
        updateStatus={isSavingLayerTree ? "pending" : updateStatus}
        onUpdate={handleExternalSubmit}
        saveButtonText="Spara"
        createdBy={group?.createdBy}
        createdDate={group?.createdDate}
        lastSavedBy={group?.lastSavedBy}
        lastSavedDate={group?.lastSavedDate}
        isDirty={(isDirty || layerTreeDirty) && availabilityPeriodValid}
        history={history}
        warning={
          <Box sx={{ mt: 1 }}>
            <Button
              variant="outlined"
              color="error"
              startIcon={<DeleteOutlineIcon />}
              onClick={handleDeleteClick}
              disabled={isDeletingGroup}
              sx={{
                width: "100%",
                justifyContent: "center",
                borderStyle: "dashed",
              }}
            >
              {t("groups.deleteGroupButton")}
            </Button>
          </Box>
        }
      >
        <FormContainer
          onSubmit={onSubmit}
          formRef={formRef}
          noValidate={false}
        >
          <FormPanel title={t("common.information")}>
            <FormFieldGrid>
              <FormFieldRow>
                <TextField
                  label={t("common.name")}
                  fullWidth
                  variant="outlined"
                  {...register("name", {
                    required: `${t("common.required")}`,
                  })}
                  error={!!errors.name}
                  helperText={
                    (errors.name as { message?: string } | undefined)?.message
                  }
                />
              </FormFieldRow>
              <FormFieldRow>
                <TextField
                  label={t("groups.internalName")}
                  fullWidth
                  variant="outlined"
                  {...register("internalName")}
                />
              </FormFieldRow>
              <FormFieldRow>
                <Controller
                  name="type"
                  control={control}
                  rules={{ required: `${t("common.required")}` }}
                  render={({ field, fieldState }) => (
                    <SelectWithHelp
                      labelKey="groups.type"
                      helpKey="groups.type"
                      {...field}
                      value={(field.value as string) ?? ""}
                      error={Boolean(fieldState.error)}
                      helperText={fieldState.error?.message}
                    >
                      {Object.keys(GroupType).map((key) => {
                        const value =
                          GroupType[key as keyof typeof GroupType];
                        return (
                          <MenuItem key={key} value={value}>
                            {t(`groupType.${key}`)}
                          </MenuItem>
                        );
                      })}
                    </SelectWithHelp>
                  )}
                />
              </FormFieldRow>
            </FormFieldGrid>
          </FormPanel>
          {/* Only a layer group reaches users, in the maps' layer trees. */}
          {group.type !== GroupType.SEARCH ? (
            <>
              <FormPanel title={t("groups.availability")}>
                <FormFieldGrid columns={2}>
                  <FormFieldRow fullWidth>
                    <Controller
                      name="options.visible"
                      control={control}
                      render={({ field }) => (
                        <FormControlLabel
                          control={
                            <Checkbox
                              checked={Boolean(field.value)}
                              onChange={(event) =>
                                field.onChange(event.target.checked)
                              }
                            />
                          }
                          label={
                            <InlineLabelWithHelp
                              label={t("groups.available")}
                              help={t("groups.help.available")}
                            />
                          }
                        />
                      )}
                    />
                  </FormFieldRow>
                  <FormFieldRow>
                    <TextFieldWithHelp
                      labelKey="groups.availableFrom"
                      helpKey="groups.help.availableFrom"
                      type="datetime-local"
                      fullWidth
                      {...register("options.visibleFrom")}
                    />
                  </FormFieldRow>
                  <FormFieldRow>
                    <TextFieldWithHelp
                      labelKey="groups.availableUntil"
                      helpKey="groups.help.availableUntil"
                      type="datetime-local"
                      fullWidth
                      {...register("options.visibleUntil")}
                    />
                  </FormFieldRow>
                  <FormFieldRow fullWidth>
                    <VisibleForGroupsField control={control} />
                  </FormFieldRow>
                  <FormFieldRow fullWidth>
                    <AvailabilityStatus control={control} />
                  </FormFieldRow>
                </FormFieldGrid>
              </FormPanel>
              <FormPanel title={t("layerTree.title")}>
                <UndoProvider value={history}>
                  <LayerTreeEditor
                    mode="group"
                    ownerId={group.id}
                    draft={layerTreeDraft}
                    onDraftChange={setLayerTreeDraft}
                    presence={
                      presenceResource
                        ? { resource: presenceResource, data: presence }
                        : undefined
                    }
                  />
                </UndoProvider>
              </FormPanel>
            </>
          ) : null}
          <FormPanel title={t("groups.rolesAndLocking")}>
            <FormFieldGrid>
              <FormFieldRow>
                <Controller
                  name="locked"
                  control={control}
                  render={({ field }) => (
                    <FormControlLabel
                      control={
                        <Checkbox
                          checked={Boolean(field.value)}
                          onChange={(event) =>
                            field.onChange(event.target.checked)
                          }
                        />
                      }
                      label={
                        <InlineLabelWithHelp
                          label={t("groups.locked")}
                          help={t("groups.lockedHelp")}
                        />
                      }
                    />
                  )}
                />
              </FormFieldRow>
              <FormFieldRow fullWidth>
                <Controller
                  name="roleIds"
                  control={control}
                  render={({ field }) => {
                    const value = Array.isArray(field.value)
                      ? (field.value as string[])
                      : [];
                    const selectedRoles = roles.filter((role) =>
                      value.includes(role.id),
                    );

                    return (
                      <Box>
                        <FieldLabelAbove
                          htmlFor="group-restricted-roles"
                          label={t("groups.restrictedToRoles")}
                          help={t("groups.restrictedToRolesHelp")}
                        />
                        <Autocomplete<Role, true, false, false>
                          id="group-restricted-roles"
                          multiple
                          options={roles}
                          value={selectedRoles}
                          loading={isLoadingRoles}
                          disabled={isLoadingRoles}
                          getOptionLabel={(option) =>
                            option.title || option.code
                          }
                          isOptionEqualToValue={(option, value) =>
                            option.id === value.id
                          }
                          onChange={(_, selected) =>
                            field.onChange(selected.map((role) => role.id))
                          }
                          renderValue={(value, getItemProps) =>
                            value.map((option, index) => (
                              <Chip
                                label={option.title || option.code}
                                {...getItemProps({ index })}
                                key={option.id}
                              />
                            ))
                          }
                          renderInput={(params) => (
                            <TextField
                              {...params}
                              placeholder={
                                isLoadingRoles
                                  ? t("common.loading")
                                  : undefined
                              }
                            />
                          )}
                        />
                      </Box>
                    );
                  }}
                />
              </FormFieldRow>
            </FormFieldGrid>
          </FormPanel>
          <UsedInMapsPanel
            rows={maps.map((map) => ({
              id: String(map.id),
              map: map.name,
              mapId: map.id,
            }))}
            isLoading={isLoadingMaps}
            emptyMessage={t("groups.usedInMapsNone")}
          />
        </FormContainer>
      </FormActionPanel>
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
                void handleDeleteGroup();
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
            values={{ name: group?.name ?? "" }}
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
              values={{ name: group?.name ?? "" }}
              components={{ strong: <strong /> }}
            />
          }
          value={deleteConfirmName}
          onChange={(e) => setDeleteConfirmName(e.target.value)}
          disabled={isDeletingGroup}
        />
      </DialogWrapper>
      <UnsavedChangesGuard when={isDirty || layerTreeDirty} />
    </Page>
  );
}

export default GroupSettings;
