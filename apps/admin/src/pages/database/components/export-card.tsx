import { useState } from "react";
import {
  Card,
  CardContent,
  CardActions,
  Typography,
  Button,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  FormControlLabel,
  Switch,
  Box,
  Alert,
  CircularProgress,
  Divider,
} from "@mui/material";
import { Download as DownloadIcon } from "@mui/icons-material";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";

import {
  useExportDatabase,
  useDatabaseStatus,
} from "../../../api/database/hooks";

interface ExportOptions {
  includeData: boolean;
  schemaOnly: boolean;
  dataOnly: boolean;
  compress: boolean;
}

type ContentOption = "includeData" | "schemaOnly" | "dataOnly";

const CONTENT_OPTIONS: ContentOption[] = [
  "includeData",
  "schemaOnly",
  "dataOnly",
];

export default function DatabaseExportCard() {
  const { t } = useTranslation();
  const [options, setOptions] = useState<ExportOptions>({
    includeData: true,
    schemaOnly: false,
    dataOnly: false,
    compress: false,
  });

  const exportMutation = useExportDatabase();
  const { data, isLoading: statusLoading } = useDatabaseStatus();
  const pgDumpMissing = data ? !data.tools.pg_dump.available : false;

  const handleExport = () => {
    exportMutation.mutate(options, {
      onSuccess: () => {
        toast.success(t("database.export.success"));
      },
      onError: (error: unknown) => {
        const errorMessage = error instanceof Error ? error.message : undefined;
        toast.error(errorMessage ?? t("database.export.error"));
      },
    });
  };

  // The content options are mutually exclusive, turning one on turns the others off
  const handleContentChange = (key: ContentOption, checked: boolean) => {
    setOptions((prev) => ({
      ...prev,
      ...(checked
        ? { includeData: false, schemaOnly: false, dataOnly: false }
        : {}),
      [key]: checked,
    }));
  };

  if (statusLoading) {
    return (
      <Card sx={{ height: "100%", display: "flex", flexDirection: "column" }}>
        <CardContent
          sx={{
            flexGrow: 1,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
            <CircularProgress size={24} />
            <Typography>{t("common.loading")}</Typography>
          </Box>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card sx={{ height: "100%", display: "flex", flexDirection: "column" }}>
      <CardContent sx={{ flexGrow: 1 }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 2 }}>
          <DownloadIcon color="primary" />
          <Typography variant="h6">{t("database.export.title")}</Typography>
        </Box>

        <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
          {t("database.export.description")}
        </Typography>

        <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
          <FormControl fullWidth>
            <InputLabel>{t("database.export.format")}</InputLabel>
            <Select value="sql" label={t("database.export.format")}>
              <MenuItem value="sql">
                {t("database.export.formats.sql")}
              </MenuItem>
            </Select>
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ mt: 1, display: "block" }}
            >
              {t("database.export.formats.sql.desc")}
            </Typography>
          </FormControl>

          {CONTENT_OPTIONS.map((key) => (
            <Box key={key}>
              <FormControlLabel
                control={
                  <Switch
                    checked={options[key]}
                    onChange={(e) => handleContentChange(key, e.target.checked)}
                  />
                }
                label={t(`database.export.${key}`)}
              />
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ display: "block" }}
              >
                {t(`database.export.${key}.desc`)}
              </Typography>
            </Box>
          ))}

          <Box>
            <FormControlLabel
              control={
                <Switch
                  checked={options.compress}
                  onChange={(e) =>
                    setOptions((prev) => ({
                      ...prev,
                      compress: e.target.checked,
                    }))
                  }
                />
              }
              label={t("database.export.compress")}
            />
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ display: "block" }}
            >
              {t("database.export.compress.desc")}
            </Typography>
          </Box>
        </Box>

        {pgDumpMissing && (
          <Alert severity="warning" sx={{ mt: 2 }}>
            <Typography variant="body2">
              {t("database.export.pgDumpMissing")}
            </Typography>
          </Alert>
        )}

        {exportMutation.isError && (
          <Alert severity="error" sx={{ mt: 2 }}>
            <Typography variant="body2">
              {exportMutation.error instanceof Error
                ? exportMutation.error.message
                : t("database.export.error")}
            </Typography>
          </Alert>
        )}
      </CardContent>

      <Divider />

      <CardActions>
        <Button
          variant="contained"
          startIcon={
            exportMutation.isPending ? (
              <CircularProgress size={20} />
            ) : (
              <DownloadIcon />
            )
          }
          onClick={handleExport}
          disabled={exportMutation.isPending || pgDumpMissing}
          fullWidth
        >
          {exportMutation.isPending
            ? t("database.export.exporting")
            : t("database.export.startExport")}
        </Button>
      </CardActions>
    </Card>
  );
}
