import {
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Typography,
} from "@mui/material";
import { useRef, useState, type RefObject } from "react";
import { useTranslation } from "react-i18next";

import { useUndoStack } from "../../undo/use-undo-stack";
import { useUndoableState } from "../../undo/use-undoable-state";
import LayerInfoclickButton from "../layer-infoclick-button";
import { DEFAULT_LAYER_DISPLAY_SETTINGS, type LayerFormValues } from "./types";

interface LayerFormDialogProps {
  open: boolean;
  layerId: string;
  layerName: string;
  initialValues?: LayerFormValues;
  /** Exclusive parent groups manage visibility via radio selection in Kartlager. */
  disableVisibleAtStart?: boolean;
  onClose: () => void;
  onSubmit: (values: LayerFormValues) => void;
}

interface LayerFormDialogBodyProps {
  layerId: string;
  layerName: string;
  initialValues?: LayerFormValues;
  disableVisibleAtStart?: boolean;
  /** The dialog's own element, where its undo stack takes the keys. */
  paperRef: RefObject<HTMLDivElement | null>;
  onClose: () => void;
  onSubmit: (values: LayerFormValues) => void;
}

function LayerFormDialogBody({
  layerId,
  layerName,
  initialValues,
  disableVisibleAtStart = false,
  paperRef,
  onClose,
  onSubmit,
}: LayerFormDialogBodyProps) {
  const { t } = useTranslation();
  const initial = initialValues ?? DEFAULT_LAYER_DISPLAY_SETTINGS;
  // The dialog's own undo stack while it is open; OK is one step on the page.
  // The infoclick template keeps the history of its editor.
  const undo = useUndoStack({ itemKey: layerId, scope: paperRef });
  const [layerVisibleAtStart, changeLayerVisibleAtStart] = useUndoableState(
    undo,
    "layerVisibleAtStart",
    initial.layerVisibleAtStart,
  );
  const [layerInfoBox, setLayerInfoBox] = useState(initial.layerInfoBox);

  const handleSubmit = () => {
    onSubmit({
      layerVisibleAtStart: disableVisibleAtStart
        ? (initialValues?.layerVisibleAtStart ?? false)
        : layerVisibleAtStart,
      layerInfoBox: layerInfoBox.trim(),
    });
  };

  return (
    <>
      <DialogTitle>{t("layerTree.background.editLayer")}</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          {layerName}
        </Typography>

        <FormControlLabel
          control={
            <Checkbox
              checked={
                disableVisibleAtStart
                  ? (initialValues?.layerVisibleAtStart ?? false)
                  : layerVisibleAtStart
              }
              disabled={disableVisibleAtStart}
              onChange={(event) =>
                changeLayerVisibleAtStart(event.target.checked)
              }
            />
          }
          label={t("map.layerVisibleAtStart")}
        />

        <LayerInfoclickButton
          layerId={layerId}
          value={layerInfoBox}
          onChange={setLayerInfoBox}
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t("common.cancel")}</Button>
        <Button onClick={handleSubmit} variant="contained">
          {t("common.dialog.okBtn")}
        </Button>
      </DialogActions>
    </>
  );
}

export default function LayerFormDialog({
  open,
  layerId,
  layerName,
  initialValues,
  disableVisibleAtStart = false,
  onClose,
  onSubmit,
}: LayerFormDialogProps) {
  const paper = useRef<HTMLDivElement>(null);
  const formKey = initialValues
    ? `${layerName}-${JSON.stringify(initialValues)}-${disableVisibleAtStart}`
    : layerName;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="sm"
      slotProps={{ paper: { ref: paper } }}
    >
      {open ? (
        <LayerFormDialogBody
          key={formKey}
          layerId={layerId}
          layerName={layerName}
          initialValues={initialValues}
          disableVisibleAtStart={disableVisibleAtStart}
          paperRef={paper}
          onClose={onClose}
          onSubmit={onSubmit}
        />
      ) : null}
    </Dialog>
  );
}
