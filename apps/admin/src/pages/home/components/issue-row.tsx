import type { ReactNode } from "react";
import { Box, Stack, Typography } from "@mui/material";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutlined";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import { useTranslation } from "react-i18next";

export type IssueSeverity = "error" | "warning";

interface IssueRowProps {
  severity: IssueSeverity;
  title: string;
  description?: ReactNode;
  meta?: string;
  actions: ReactNode;
}

export default function IssueRow({
  severity,
  title,
  description,
  meta,
  actions,
}: IssueRowProps) {
  const { t } = useTranslation();
  const Icon = severity === "error" ? ErrorOutlineIcon : WarningAmberIcon;

  return (
    <Box
      component="li"
      sx={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "flex-start",
        columnGap: 3,
        rowGap: 1,
        px: 2,
        py: 1.5,
        borderTop: 1,
        borderColor: "divider",
      }}
    >
      <Stack
        direction="row"
        spacing={1.5}
        sx={{ flex: "1 1 420px", minWidth: 0 }}
      >
        <Icon
          color={severity}
          titleAccess={t(`home.issues.${severity}`)}
          sx={{ mt: 0.25 }}
        />
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="subtitle2" component="p">
            {title}
          </Typography>
          {description && (
            <Typography variant="body2" color="text.secondary">
              {description}
            </Typography>
          )}
          {meta && (
            <Typography variant="caption" component="p" color="text.secondary">
              {meta}
            </Typography>
          )}
        </Box>
      </Stack>
      <Stack direction="row" sx={{ flexWrap: "wrap", gap: 1, ml: "auto" }}>
        {actions}
      </Stack>
    </Box>
  );
}
