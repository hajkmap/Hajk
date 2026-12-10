import { useState } from "react";
import {
  Card,
  CardContent,
  Typography,
  Box,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  IconButton,
  Chip,
  Tooltip,
  CircularProgress,
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
  Button,
} from "@mui/material";
import {
  Download as DownloadIcon,
  Delete as DeleteIcon,
  Storage as StorageIcon,
} from "@mui/icons-material";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";

import {
  useDatabaseStatus,
  useDeleteDatabaseExport,
  useDownloadDatabaseExport,
} from "../../../api/database/hooks";

const formatFileSize = (bytes: number): string => {
  if (bytes === 0) return "0 Bytes";
  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
};

const getFileType = (fileName: string): string => {
  const name = fileName.toLowerCase();
  if (name.endsWith(".sql.gz")) return "SQL (gzip)";
  if (name.endsWith(".sql")) return "SQL";
  if (name.endsWith(".dump")) return "Custom";
  if (name.endsWith(".tar")) return "TAR";
  return "Unknown";
};

export default function DatabaseExportsList() {
  const { t } = useTranslation();
  const [fileToDelete, setFileToDelete] = useState<string | null>(null);

  const { data, isLoading, error } = useDatabaseStatus();
  const downloadMutation = useDownloadDatabaseExport();
  const deleteMutation = useDeleteDatabaseExport();

  const handleDownload = (fileName: string) => {
    downloadMutation.mutate(fileName, {
      onError: () => toast.error(t("database.exports.downloadError")),
    });
  };

  const handleConfirmDelete = () => {
    if (!fileToDelete) return;
    deleteMutation.mutate(fileToDelete, {
      onSuccess: () => toast.success(t("database.exports.deleteSuccess")),
      onError: () => toast.error(t("database.exports.deleteError")),
      onSettled: () => setFileToDelete(null),
    });
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent>
          <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
            <CircularProgress size={24} />
            <Typography>{t("database.exports.loading")}</Typography>
          </Box>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardContent>
          <Alert severity="error">
            <Typography variant="h6" gutterBottom>
              {t("database.exports.error")}
            </Typography>
            <Typography variant="body2">
              {error instanceof Error ? error.message : "Unknown error"}
            </Typography>
          </Alert>
        </CardContent>
      </Card>
    );
  }

  const exports = data?.exports ?? [];

  return (
    <Card>
      <CardContent>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 2 }}>
          <StorageIcon color="primary" />
          <Typography variant="h6">{t("database.exports.title")}</Typography>
        </Box>

        {exports.length === 0 ? (
          <Typography variant="body2" color="text.secondary">
            {t("database.exports.noExports")}
          </Typography>
        ) : (
          <TableContainer component={Paper} variant="outlined">
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>{t("database.exports.table.name")}</TableCell>
                  <TableCell>{t("database.exports.table.type")}</TableCell>
                  <TableCell>{t("database.exports.table.size")}</TableCell>
                  <TableCell>{t("database.exports.table.created")}</TableCell>
                  <TableCell align="right">{t("common.actions")}</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {exports.map((exportFile) => (
                  <TableRow key={exportFile.name}>
                    <TableCell>
                      <Typography variant="body2" noWrap>
                        {exportFile.name}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={getFileType(exportFile.name)}
                        size="small"
                        color="primary"
                        variant="outlined"
                      />
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2">
                        {formatFileSize(exportFile.size)}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2">
                        {new Date(exportFile.created).toLocaleString()}
                      </Typography>
                    </TableCell>
                    <TableCell align="right">
                      <Tooltip title={t("database.exports.download")}>
                        <IconButton
                          size="small"
                          onClick={() => handleDownload(exportFile.name)}
                          disabled={downloadMutation.isPending}
                        >
                          <DownloadIcon />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title={t("database.exports.delete")}>
                        <IconButton
                          size="small"
                          onClick={() => setFileToDelete(exportFile.name)}
                          color="error"
                        >
                          <DeleteIcon />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </CardContent>

      <Dialog open={fileToDelete !== null} onClose={() => setFileToDelete(null)}>
        <DialogTitle>{t("database.exports.deleteConfirmTitle")}</DialogTitle>
        <DialogContent>
          <DialogContentText>
            {t("database.exports.deleteConfirmText", { fileName: fileToDelete })}
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setFileToDelete(null)}>
            {t("common.cancel")}
          </Button>
          <Button
            color="error"
            variant="contained"
            onClick={handleConfirmDelete}
            disabled={deleteMutation.isPending}
          >
            {t("database.exports.delete")}
          </Button>
        </DialogActions>
      </Dialog>
    </Card>
  );
}
