import { ToggleButton, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";
import ArrowRightAltIcon from "@mui/icons-material/ArrowRightAlt";
import TextFieldsIcon from "@mui/icons-material/TextFields";
import TouchAppIcon from "@mui/icons-material/TouchApp";
import HajkToolTip from "components/HajkToolTip";
import {
  IconPoint,
  IconLine,
  IconPolygon,
  IconCircle,
  IconRect,
} from "components/DrawIcons";
import { DRAW_TYPES } from "../constants";
import IconToggleGroup from "./IconToggleGroup";

// Same icons as Measurer where there is one, so the two tools look alike.
const SvgImg = styled("img")({ height: 24, width: 24 });
const ICONS = {
  Point: <SvgImg src={IconPoint()} alt="" />,
  LineString: <SvgImg src={IconLine()} alt="" />,
  Polygon: <SvgImg src={IconPolygon()} alt="" />,
  Circle: <SvgImg src={IconCircle()} alt="" />,
  Rectangle: <SvgImg src={IconRect()} alt="" />,
  Arrow: <ArrowRightAltIcon />,
  Text: <TextFieldsIcon />,
  Select: <TouchAppIcon />,
};

// Toolbar order. Types missing here (shouldn't happen) are appended last.
const ORDER = [
  "Point",
  "LineString",
  "Polygon",
  "Circle",
  "Rectangle",
  "Arrow",
  "Text",
  "Select",
];
const orderOf = (type) => {
  const i = ORDER.indexOf(type);
  return i === -1 ? ORDER.length : i;
};

const DrawTypeSelector = (props) => {
  const { allowedTypes = null } = props;

  // Filter drawtypes if allowedTypes is set
  const drawTypes = (
    allowedTypes
      ? DRAW_TYPES.filter((dt) => allowedTypes.includes(dt.type))
      : DRAW_TYPES
  )
    .slice()
    .sort((a, b) => orderOf(a.type) - orderOf(b.type));

  return (
    <IconToggleGroup
      // Up to 4 per row, fewer when an editable layer restricts the types,
      // so a short toolbar doesn't end with empty cells.
      columns={Math.min(4, drawTypes.length)}
      exclusive
      fullWidth
      size="small"
      aria-label="Typ"
      value={props.activeDrawType}
      // Ignore clicks on the selected button, so a type is always selected.
      onChange={(e, value) => value && props.setActiveDrawType(value)}
    >
      {drawTypes.map((option) => (
        <HajkToolTip
          key={option.type}
          title={
            <>
              <Typography variant="subtitle2" component="span">
                {option.label}
              </Typography>
              <br />
              {option.tooltip}
            </>
          }
        >
          <ToggleButton value={option.type} aria-label={option.label}>
            {ICONS[option.type] ?? option.label}
          </ToggleButton>
        </HajkToolTip>
      ))}
    </IconToggleGroup>
  );
};

export default DrawTypeSelector;
