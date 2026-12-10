import { useState } from "react";
import {
  Card,
  CardContent,
  Typography,
  FormControl,
  FormControlLabel,
  FormLabel,
  Radio,
  RadioGroup,
  Switch,
  Box,
  Alert,
  Divider,
  Stack,
} from "@mui/material";
import { Terminal as TerminalIcon } from "@mui/icons-material";
import { useTranslation } from "react-i18next";

import { useDatabaseStatus } from "../../../api/database/hooks";
import CommandBlock from "./command-block";
import {
  buildGuideCommands,
  GuideContent,
  GuideOptions,
} from "./guide-commands";

const CONTENT_OPTIONS: GuideContent[] = [
  "includeData",
  "schemaOnly",
  "dataOnly",
];

export default function DatabaseImportCard() {
  const { t } = useTranslation();
  const { data } = useDatabaseStatus();
  const [options, setOptions] = useState<GuideOptions>({
    content: "includeData",
    compress: false,
    clean: false,
  });

  const commands = buildGuideCommands(options, data?.connection ?? null);
  const isDataOnly = options.content === "dataOnly";

  return (
    <Card sx={{ height: "100%", display: "flex", flexDirection: "column" }}>
      <CardContent sx={{ flexGrow: 1 }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 2 }}>
          <TerminalIcon color="primary" />
          <Typography variant="h6">{t("database.import.title")}</Typography>
        </Box>

        <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
          {t("database.guide.description")}
        </Typography>

        <Stack spacing={1}>
          <FormControl>
            <FormLabel>{t("database.guide.content")}</FormLabel>
            <RadioGroup
              value={options.content}
              onChange={(e) =>
                setOptions((prev) => ({
                  ...prev,
                  content: e.target.value as GuideContent,
                }))
              }
            >
              {CONTENT_OPTIONS.map((key) => (
                <FormControlLabel
                  key={key}
                  value={key}
                  control={<Radio size="small" />}
                  label={t(`database.export.${key}`)}
                />
              ))}
            </RadioGroup>
          </FormControl>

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
          </Box>

          <Box>
            <FormControlLabel
              control={
                <Switch
                  checked={options.clean && !isDataOnly}
                  disabled={isDataOnly}
                  onChange={(e) =>
                    setOptions((prev) => ({ ...prev, clean: e.target.checked }))
                  }
                />
              }
              label={t("database.guide.clean")}
            />
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ display: "block" }}
            >
              {t("database.guide.clean.desc")}
            </Typography>
          </Box>
        </Stack>

        <Divider sx={{ my: 2 }} />

        <Stack spacing={2}>
          <CommandBlock
            title={t("database.guide.step.export")}
            description={t("database.guide.step.export.desc")}
            command={commands.exportCommand}
          />
          <CommandBlock
            title={t("database.guide.step.backup")}
            description={t("database.guide.step.backup.desc")}
            command={commands.backupCommand}
          />
          {commands.createDbCommand && (
            <CommandBlock
              title={t("database.guide.step.createDb")}
              description={t("database.guide.step.createDb.desc")}
              command={commands.createDbCommand}
            />
          )}
          <CommandBlock
            title={t("database.guide.step.import")}
            description={
              isDataOnly
                ? t("database.guide.step.import.dataOnlyDesc")
                : t("database.guide.step.import.desc")
            }
            command={commands.importCommand}
          />
        </Stack>

        <Stack spacing={1} sx={{ mt: 2 }}>
          <Alert severity="info">
            {t("database.guide.sameSchemaAndVersion", {
              schema: commands.schema,
            })}
          </Alert>
          {options.content !== "schemaOnly" && (
            <>
              <Alert severity="info">
                {t("database.guide.environmentUrls")}
              </Alert>
              <Alert severity="info">{t("database.guide.files")}</Alert>
            </>
          )}
          {options.clean && !isDataOnly && (
            <Alert severity="warning">{t("database.guide.cleanWarning")}</Alert>
          )}
          {options.compress && (
            <Alert severity="info">
              {t("database.guide.compressWindows", {
                fileName: commands.fileName,
              })}
            </Alert>
          )}
          {!data?.connection && (
            <Alert severity="info">{t("database.guide.placeholders")}</Alert>
          )}
          <Alert severity="info">{t("database.guide.password")}</Alert>
        </Stack>
      </CardContent>
    </Card>
  );
}
