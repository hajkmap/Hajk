import type { ReactNode } from "react";
import { Link } from "react-router";
import {
  Avatar,
  Box,
  Button,
  Card,
  CardActions,
  CardContent,
  Divider,
  Stack,
  Typography,
} from "@mui/material";
import Grid from "@mui/material/Grid";
import { alpha } from "@mui/material/styles";
import { useTranslation } from "react-i18next";

interface SummaryCardProps {
  icon: ReactNode;
  title: string;
  subtitle?: string;
  chip?: ReactNode;
  favorite?: ReactNode;
  counts: { label: string; value: number }[];
  lastSavedBy?: string;
  lastSavedDate?: string;
  links: { label: string; to: string }[];
  action?: ReactNode;
}

export default function SummaryCard({
  icon,
  title,
  subtitle,
  chip,
  favorite,
  counts,
  lastSavedBy,
  lastSavedDate,
  links,
  action,
}: SummaryCardProps) {
  const { t } = useTranslation();

  return (
    <Card
      variant="outlined"
      sx={{ height: "100%", display: "flex", flexDirection: "column" }}
    >
      <CardContent sx={{ pb: 1 }}>
        <Stack spacing={2}>
          <Stack
            direction="row"
            spacing={1.5}
            sx={{ alignItems: "flex-start", justifyContent: "space-between" }}
          >
            <Stack
              direction="row"
              spacing={1.5}
              sx={{ alignItems: "center", minWidth: 0 }}
            >
              <Avatar
                variant="rounded"
                sx={{
                  bgcolor: (theme) => alpha(theme.palette.primary.main, 0.12),
                  color: "primary.main",
                }}
              >
                {icon}
              </Avatar>
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="subtitle1" component="h3" noWrap>
                  {title}
                </Typography>
                <Typography variant="body2" color="text.secondary" noWrap>
                  {subtitle ?? "–"}
                </Typography>
              </Box>
            </Stack>
            <Stack
              direction="row"
              spacing={0.5}
              sx={{ alignItems: "center", flexShrink: 0 }}
            >
              {chip}
              {favorite}
            </Stack>
          </Stack>

          <Grid container spacing={1}>
            {counts.map((count) => (
              <Grid key={count.label} size={4}>
                <Typography variant="caption" color="text.secondary">
                  {count.label}
                </Typography>
                <Typography variant="h5" component="p">
                  {count.value}
                </Typography>
              </Grid>
            ))}
          </Grid>

          {lastSavedBy && lastSavedDate && (
            <Typography variant="body2" color="text.secondary">
              {t("common.lastSavedBy", {
                lastSavedBy,
                lastSavedDate: new Date(lastSavedDate).toLocaleDateString(
                  "sv-SE",
                ),
              })}
            </Typography>
          )}
        </Stack>
      </CardContent>

      <Divider sx={{ mx: 2, mt: "auto" }} />

      <CardActions sx={{ p: 2, flexWrap: "wrap", gap: 1 }} disableSpacing>
        {links.map((link) => (
          <Button
            key={link.to}
            component={Link}
            to={link.to}
            variant="outlined"
            color="inherit"
            size="small"
          >
            {link.label}
          </Button>
        ))}
        {action}
      </CardActions>
    </Card>
  );
}
