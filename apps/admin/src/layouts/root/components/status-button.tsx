import { useState } from "react";
import { Link as RouterLink } from "react-router";
import {
  Badge,
  Box,
  Button,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Popover,
  Typography,
} from "@mui/material";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutlined";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutlined";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import HajkTooltip from "../../../components/hajk-tooltip";
import { useIssues, type Issue } from "../../../hooks/use-issues";

const MAX_ISSUES = 5;
const POPOVER_ID = "header-status-popover";

function issueTitle(issue: Issue, t: TFunction): string {
  switch (issue.kind) {
    case "service":
      return t("home.issues.serviceNotResponding", {
        name: issue.service.name,
      });
    case "map":
      return t("home.issues.mapNoTools", { name: issue.map.name });
    case "group":
      return t("home.issues.groupNoLayers", { name: issue.group.name });
  }
}

function issueLink(issue: Issue): string {
  switch (issue.kind) {
    case "service":
      return `/services/${issue.service.id}`;
    case "map":
      return `/maps/${issue.map.id}?tab=tools`;
    case "group":
      return `/groups/${issue.group.id}`;
  }
}

export default function StatusButton() {
  const { t } = useTranslation();
  const { errors, warnings, loading } = useIssues();
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);

  if (loading) {
    return null;
  }

  const issues = [
    ...errors.map((issue) => ({ issue, severity: "error" as const })),
    ...warnings.map((issue) => ({ issue, severity: "warning" as const })),
  ];
  const summary =
    issues.length === 0
      ? t("common.status.noIssues")
      : [
          errors.length > 0 &&
            t("home.issues.errorCount", { count: errors.length }),
          warnings.length > 0 &&
            t("home.issues.warningCount", { count: warnings.length }),
        ]
          .filter(Boolean)
          .join(", ");
  const close = () => setAnchorEl(null);

  const icon =
    errors.length > 0 ? (
      <ErrorOutlineIcon />
    ) : warnings.length > 0 ? (
      <WarningAmberIcon />
    ) : (
      <CheckCircleOutlineIcon />
    );

  return (
    <>
      <HajkTooltip title={summary}>
        <IconButton
          aria-haspopup="dialog"
          aria-expanded={anchorEl !== null}
          aria-controls={anchorEl ? POPOVER_ID : undefined}
          onClick={(event) => setAnchorEl(event.currentTarget)}
          sx={{ ml: "auto", color: "text.secondary" }}
        >
          <Badge
            badgeContent={issues.length}
            color={errors.length > 0 ? "error" : "warning"}
            max={99}
          >
            {icon}
          </Badge>
        </IconButton>
      </HajkTooltip>

      <Popover
        id={POPOVER_ID}
        open={anchorEl !== null}
        anchorEl={anchorEl}
        onClose={close}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        slotProps={{ paper: { sx: { width: 360, maxWidth: "90vw" } } }}
      >
        <Box sx={{ px: 2, pt: 1.5, pb: 1 }}>
          <Typography variant="subtitle1" component="h2">
            {t("home.issues.title")}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {summary}
          </Typography>
        </Box>

        {issues.length > 0 && (
          <List dense disablePadding>
            {issues.slice(0, MAX_ISSUES).map(({ issue, severity }) => (
              <ListItemButton
                key={`${issue.kind}-${issueLink(issue)}`}
                component={RouterLink}
                to={issueLink(issue)}
                onClick={close}
              >
                <ListItemIcon sx={{ minWidth: 36 }}>
                  {severity === "error" ? (
                    <ErrorOutlineIcon color="error" fontSize="small" />
                  ) : (
                    <WarningAmberIcon color="warning" fontSize="small" />
                  )}
                </ListItemIcon>
                <ListItemText primary={issueTitle(issue, t)} />
              </ListItemButton>
            ))}
          </List>
        )}

        {issues.length > 0 && (
          <Box sx={{ px: 1, py: 0.5, borderTop: 1, borderColor: "divider" }}>
            <Button component={RouterLink} to="/" size="small" onClick={close}>
              {t("common.status.showAll")}
            </Button>
          </Box>
        )}
      </Popover>
    </>
  );
}
