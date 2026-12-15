import { alpha, type Theme } from "@mui/material/styles";

export const primaryChipSx = {
  bgcolor: (theme: Theme) => alpha(theme.palette.primary.main, 0.12),
  color: (theme: Theme) =>
    theme.palette.mode === "dark"
      ? theme.palette.primary.light
      : theme.palette.primary.dark,
  fontWeight: 600,
};

export const errorChipSx = {
  bgcolor: (theme: Theme) => alpha(theme.palette.error.main, 0.12),
  color: (theme: Theme) =>
    theme.palette.mode === "dark"
      ? theme.palette.error.light
      : theme.palette.error.dark,
  fontWeight: 600,
};

export const warningChipSx = {
  bgcolor: (theme: Theme) => alpha(theme.palette.warning.main, 0.16),
  color: (theme: Theme) =>
    theme.palette.mode === "dark"
      ? theme.palette.warning.light
      : theme.palette.warning.dark,
  fontWeight: 600,
};
