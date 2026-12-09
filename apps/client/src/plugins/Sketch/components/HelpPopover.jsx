import { Popover, Typography } from "@mui/material";

// Shows the current activity's help text in a popover, anchored to the
// (?) button in the window header.
const HelpPopover = ({ anchorEl, onClose, text }) => {
  return (
    <Popover
      open={Boolean(anchorEl) && Boolean(text)}
      anchorEl={anchorEl}
      onClose={onClose}
      anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
      transformOrigin={{ vertical: "top", horizontal: "right" }}
    >
      <Typography variant="body2" sx={{ p: 1.5, maxWidth: 280 }}>
        {text}
      </Typography>
    </Popover>
  );
};

export default HelpPopover;
