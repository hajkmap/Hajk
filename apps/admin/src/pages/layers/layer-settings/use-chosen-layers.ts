import { useMemo, useState } from "react";
import type { GridRowId, GridRowSelectionModel } from "@mui/x-data-grid";
import { useUndoSource } from "../../../components/undo/use-undo-source";
import type { UndoControls } from "../../../components/undo/use-undo-stack";
import {
  includeSelectionModel,
  isGridRowSelected,
  normalizeRowSelectionModel,
} from "../row-selection-model";

const CHOSEN_LAYERS = "chosenLayers";

interface Options {
  history: UndoControls;
  capLayers: string[];
  savedLayers: string[] | undefined;
  singleChoice: boolean;
}

export function useChosenLayers({
  history,
  capLayers,
  savedLayers,
  singleChoice,
}: Options) {
  const [selectGridId, setSelectGridId] = useState<GridRowSelectionModel>();

  const normalizedSelection = useMemo(
    () => normalizeRowSelectionModel(selectGridId),
    [selectGridId],
  );

  const filteredLayers = useMemo(() => {
    if (!capLayers) return [];

    return capLayers.map((layer, index) => {
      const isSelected = isGridRowSelected(index, normalizedSelection);
      return {
        id: index,
        layer,
        infoClick: "",
        publications: "",
        selected: isSelected,
      };
    });
  }, [capLayers, normalizedSelection]);

  const selectedRowObjects = useMemo(() => {
    if (!normalizedSelection) return undefined;

    const selectedIds: GridRowId[] =
      normalizedSelection.type === "include"
        ? Array.from(normalizedSelection.ids)
        : filteredLayers
            .map((row) => row.id)
            .filter((id) => !normalizedSelection.ids.has(id));

    return selectedIds.map(
      (id) => filteredLayers.find((row) => row.id === id)?.layer ?? "",
    );
  }, [normalizedSelection, filteredLayers]);

  const savedSelection = useMemo(
    () =>
      includeSelectionModel(
        (capLayers ?? [])
          .flatMap((name, index) =>
            (savedLayers ?? []).includes(name) ? [index] : [],
          )
          .slice(0, singleChoice ? 1 : undefined),
      ),
    [capLayers, savedLayers, singleChoice],
  );

  const savedLayersKey = (savedLayers ?? []).join("\n");
  const [shownLayersKey, setShownLayersKey] = useState(savedLayersKey);
  if (savedLayersKey !== shownLayersKey) {
    setShownLayersKey(savedLayersKey);
    setSelectGridId(undefined);
  }

  useUndoSource<GridRowSelectionModel>(history, CHOSEN_LAYERS, {
    capture: () => selectGridId ?? savedSelection,
    apply: setSelectGridId,
  });

  const changeChosenLayers = (model: GridRowSelectionModel) => {
    history.record(CHOSEN_LAYERS, selectGridId ?? savedSelection);
    setSelectGridId(model);
  };

  const typeNames = useMemo(() => {
    const selected = (selectedRowObjects ?? []).filter(Boolean);
    return selected.length > 0 ? selected : (savedLayers ?? []);
  }, [selectedRowObjects, savedLayers]);

  const isDirty = useMemo(() => {
    if (selectGridId === undefined) return false;
    const saved = [...(savedLayers ?? [])].sort();
    const current = [...(selectedRowObjects ?? [])].filter(Boolean).sort();
    if (saved.length !== current.length) return true;
    return saved.some((value, index) => value !== current[index]);
  }, [savedLayers, selectedRowObjects, selectGridId]);

  return {
    selectGridId,
    setSelectGridId,
    filteredLayers,
    selectedRowObjects,
    changeChosenLayers,
    typeNames,
    isDirty,
  };
}
