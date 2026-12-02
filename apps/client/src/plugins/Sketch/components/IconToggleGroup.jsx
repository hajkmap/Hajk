import { ToggleButtonGroup } from "@mui/material";
import { styled } from "@mui/material/styles";

// A joined toolbar of icon toggle buttons, styled like Measurer's toolbar,
// that wraps into rows of `columns` buttons.
const IconToggleGroup = styled(ToggleButtonGroup, {
  shouldForwardProp: (prop) => prop !== "columns",
})(({ theme, columns = 4 }) => ({
  display: "grid",
  gridTemplateColumns: `repeat(${columns}, 1fr)`,
  border: `2px solid ${theme.palette.divider}`,
  overflow: "hidden",
  "& .MuiToggleButtonGroup-grouped": {
    margin: 0,
    padding: 6,
    border: "none",
    borderRadius: 0,
    borderRight: `1px solid ${theme.palette.divider}`,
  },
  // No divider after the last button in each row…
  [`& .MuiToggleButtonGroup-grouped:nth-of-type(${columns}n)`]: {
    borderRight: "none",
  },
  // …and a divider above every row but the first.
  [`& .MuiToggleButtonGroup-grouped:nth-of-type(n+${columns + 1})`]: {
    borderTop: `1px solid ${theme.palette.divider}`,
  },
  "& .MuiToggleButtonGroup-grouped.Mui-selected, & .MuiToggleButtonGroup-grouped.Mui-selected:hover":
    {
      "img, svg": { marginBottom: -3 },
      borderBottom: `3px solid ${theme.palette.primary.main}`,
    },
  // The Measurer icons are black images, invert them in dark mode.
  img: {
    ...theme.applyStyles("dark", { filter: "invert(1)" }),
  },
}));

export default IconToggleGroup;
