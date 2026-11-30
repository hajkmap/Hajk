import { Button, Checkbox, FormControlLabel } from "@mui/material";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import DialogWrapper from "../flexible-dialog";
import { useUndoStack } from "../undo/use-undo-stack";
import { useUndoableState } from "../undo/use-undoable-state";
import LayerInfoclickButton from "./layer-infoclick-button";
import {
  asInfoClick,
  storedInfoClick,
  sublayerOverridesOf,
  withDefinition,
  type LayerSettingsValues,
} from "./layer-tree-settings";

interface LayerTreeLayerSettingsDialogProps {
  layerId: string;
  layerName: string;
  groupName: string;
  values: LayerSettingsValues;
  /** In an exclusive group the user picks one layer at a time. */
  exclusive: boolean;
  onClose: () => void;
  onSave: (values: LayerSettingsValues) => void;
}

/**
 * A layer's settings in one of the map's groups, as Lagerordning's layer
 * form. Open it with a `key` per layer, so it starts from that layer's values.
 */
export default function LayerTreeLayerSettingsDialog({
  layerId,
  layerName,
  groupName,
  values: initial,
  exclusive,
  onClose,
  onSave,
}: LayerTreeLayerSettingsDialogProps) {
  const { t } = useTranslation();
  // The dialog's own undo stack while it is open; OK is one step on the page.
  // The infoclick templates keep the history of their editor.
  const paper = useRef<HTMLDivElement>(null);
  const undo = useUndoStack({ itemKey: layerId, scope: paper });
  const [visibleAtStart, changeVisibleAtStart] = useUndoableState(
    undo,
    "visibleAtStart",
    initial.visibleAtStart,
  );
  const [options, setOptions] = useState(initial.options);

  return (
    <DialogWrapper
      open
      title={t("layerTree.settings.layerTitle", {
        name: layerName,
        group: groupName,
      })}
      onClose={onClose}
      fullWidth
      maxWidth="sm"
      paperRef={paper}
      actions={
        <>
          <Button onClick={onClose}>{t("common.cancel")}</Button>
          <Button
            variant="contained"
            onClick={() => {
              const info = asInfoClick(options);
              const rows = sublayerOverridesOf(options);
              onSave({
                // Not set here in an exclusive group; it keeps its value.
                visibleAtStart: exclusive
                  ? initial.visibleAtStart
                  : visibleAtStart,
                options:
                  rows.length > 0
                    ? storedInfoClick(info, rows)
                    : typeof info.definition === "string"
                      ? storedInfoClick(withDefinition(info, info.definition))
                      : storedInfoClick(info),
              });
            }}
          >
            {t("common.dialog.okBtn")}
          </Button>
        </>
      }
    >
      <FormControlLabel
        control={
          <Checkbox
            checked={visibleAtStart}
            disabled={exclusive}
            onChange={(event) => changeVisibleAtStart(event.target.checked)}
          />
        }
        label={t(
          exclusive
            ? "layerTree.settings.visibleAtStartExclusive"
            : "layerTree.settings.visibleAtStart",
        )}
      />
      <LayerInfoclickButton
        layerId={layerId}
        value={asInfoClick(options).definition ?? ""}
        onChange={(definition) =>
          setOptions((current) =>
            storedInfoClick(withDefinition(asInfoClick(current), definition)),
          )
        }
        sublayerOverrides={sublayerOverridesOf(options)}
        onSublayerOverridesChange={(rows) =>
          setOptions((current) => storedInfoClick(asInfoClick(current), rows))
        }
      />
    </DialogWrapper>
  );
}
