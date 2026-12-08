import { Grid, Paper, SvgIcon, ToggleButton, Typography } from "@mui/material";
import BlockIcon from "@mui/icons-material/Block";
import { STROKE_TYPES } from "../../constants";
import HajkToolTip from "components/HajkToolTip";
import IconToggleGroup from "../IconToggleGroup";

// A horizontal line drawn in the current text colour with the given dash.
const LineIcon = ({ dashArray }) => (
  <SvgIcon>
    <line
      x1="3"
      y1="12"
      x2="21"
      y2="12"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeDasharray={dashArray}
    />
  </SvgIcon>
);

const ICONS = {
  none: <BlockIcon />,
  solid: <LineIcon />,
  dotted: <LineIcon dashArray="0 4.5" />,
  dashed: <LineIcon dashArray="5 4" />,
};

const StrokeTypeSelector = (props) => {
  // This filter is used to remove the "none" strokeType from the select when the activeDrawType is anything but "Circle" or "Polygon"
  // This is because the "none" strokeType is only available for the activeDrawTypes "Circle" and "Polygon"
  const filteredStrokeTypes =
    props.activeDrawType === "Circle" || props.activeDrawType === "Polygon"
      ? STROKE_TYPES
      : STROKE_TYPES.filter((strokeType) => strokeType.type !== "none");

  // We want to set the initial strokeType to the current strokeType if it's available in the filteredStrokeTypes
  // Otherwise we want to set it to the first available strokeType ("none").
  const initialStrokeType = filteredStrokeTypes.find(
    (option) => option.type === props.strokeType
  )
    ? props.strokeType
    : filteredStrokeTypes[0]?.type;

  return (
    <Paper
      style={{ padding: props.includeContainer !== false ? 8 : 0 }}
      elevation={props.includeContainer !== false ? 3 : 0}
    >
      <Grid container>
        {props.includeContainer !== false ? (
          <Grid size={12}>
            <Typography variant="caption">Linjetyp</Typography>
          </Grid>
        ) : null}
        <Grid size={12}>
          <IconToggleGroup
            // Fix a rounding error that causes a pixel artifact at the rounded edge.
            sx={{ width: "calc(100% - 0.1px)" }}
            columns={filteredStrokeTypes.length}
            exclusive
            fullWidth
            size="small"
            aria-label="Linjetyp"
            value={initialStrokeType}
            // Ignore clicks on the selected button, so a type is always selected.
            onChange={(e, value) =>
              value && props.handleStrokeTypeChange(value)
            }
          >
            {filteredStrokeTypes.map((option) => (
              <HajkToolTip key={option.type} title={option.tooltip}>
                <ToggleButton value={option.type} aria-label={option.label}>
                  {ICONS[option.type] ?? option.label}
                </ToggleButton>
              </HajkToolTip>
            ))}
          </IconToggleGroup>
        </Grid>
      </Grid>
    </Paper>
  );
};

export default StrokeTypeSelector;
