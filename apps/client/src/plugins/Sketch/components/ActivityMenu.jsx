import { Grid, Paper } from "@mui/material";
import ToggleButton from "@mui/material/ToggleButton";
import HajkToolTip from "components/HajkToolTip";

import { ACTIVITIES } from "../constants";

const ActivityMenu = (props) => {
  // The OGC activity depends on AttributeEditor, so Sketch can hide it by
  // passing showOgcActivity={false}.
  const activities =
    props.showOgcActivity === false
      ? ACTIVITIES.filter((activity) => activity.id !== "OGC")
      : ACTIVITIES;
  return (
    <Grid
      container
      sx={{
        height: "100%",
        justifyContent:
          props.pluginPosition === "right" ? "flex-end" : "flex-start",
      }}
    >
      {/* Flat and transparent, with a thin line towards the content. */}
      <Paper
        elevation={0}
        square
        sx={{
          height: "100%",
          backgroundColor: "transparent",
          borderColor: "divider",
          borderStyle: "solid",
          borderWidth: 0,
          ...(props.pluginPosition === "right"
            ? { borderLeftWidth: 1 }
            : { borderRightWidth: 1 }),
        }}
      >
        {activities.map((activity) => {
          return (
            <div key={activity.id} style={{ padding: 8, paddingTop: 0 }}>
              <HajkToolTip title={activity.tooltip}>
                <ToggleButton
                  sx={{ color: "text.primary" }}
                  value={activity.id}
                  selected={props.activityId === activity.id}
                  onChange={() => {
                    props.setActivityId(activity.id);
                  }}
                >
                  {activity.icon}
                </ToggleButton>
              </HajkToolTip>
            </div>
          );
        })}
      </Paper>
    </Grid>
  );
};
export default ActivityMenu;
