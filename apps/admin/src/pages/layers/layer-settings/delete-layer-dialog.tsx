import { useState } from "react";
import { Button, CircularProgress, TextField, Typography } from "@mui/material";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlined";
import { useTranslation } from "react-i18next";
import DialogWrapper from "../../../components/flexible-dialog";

interface DeleteLayerDialogProps {
  open: boolean;
  layerName: string;
  isDeleting: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export default function DeleteLayerDialog({
  open,
  layerName,
  isDeleting,
  onClose,
  onConfirm,
}: DeleteLayerDialogProps) {
  const { t } = useTranslation();
  const [confirmName, setConfirmName] = useState("");
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    setConfirmName("");
  }

  const isNameMatching = Boolean(layerName) && confirmName === layerName;

  return (
    <DialogWrapper
      fullWidth
      open={open}
      title={t("layers.deleteLayerConfirmTitle")}
      onClose={onClose}
      actions={
        <>
          <Button
            variant="text"
            onClick={onClose}
            color="primary"
            disabled={isDeleting}
          >
            {t("common.cancel")}
          </Button>
          <Button
            variant="contained"
            color="error"
            disabled={isDeleting || !isNameMatching}
            onClick={onConfirm}
            startIcon={
              isDeleting ? (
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
        {t("layers.deleteLayerConfirmMessage", { name: layerName })}
      </Typography>
      <TextField
        fullWidth
        autoComplete="off"
        margin="normal"
        label={t("layers.deleteLayerTypeNameLabel")}
        helperText={t("layers.deleteLayerTypeNameHelper", { name: layerName })}
        value={confirmName}
        onChange={(e) => setConfirmName(e.target.value)}
        disabled={isDeleting}
      />
    </DialogWrapper>
  );
}
