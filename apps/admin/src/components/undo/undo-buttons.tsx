import { useSyncExternalStore } from "react";
import { Box, Button, Tooltip } from "@mui/material";
import UndoIcon from "@mui/icons-material/Undo";
import RedoIcon from "@mui/icons-material/Redo";
import { useTranslation } from "react-i18next";
import type { UndoControls } from "./use-undo-stack";

export default function UndoButtons({
  history,
  disabled = false,
}: {
  history: UndoControls;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  const { canUndo, canRedo } = useSyncExternalStore(
    history.subscribe,
    history.getState,
  );
  return (
    <Box sx={{ display: "flex", justifyContent: "center", gap: 0.5 }}>
      <Tooltip title={t("common.undoShortcut")}>
        <span>
          <Button
            size="small"
            startIcon={<UndoIcon />}
            disabled={disabled || !canUndo}
            onClick={() => history.undo()}
          >
            {t("common.undo")}
          </Button>
        </span>
      </Tooltip>
      <Tooltip title={t("common.redoShortcut")}>
        <span>
          <Button
            size="small"
            startIcon={<RedoIcon />}
            disabled={disabled || !canRedo}
            onClick={() => history.redo()}
          >
            {t("common.redo")}
          </Button>
        </span>
      </Tooltip>
    </Box>
  );
}
