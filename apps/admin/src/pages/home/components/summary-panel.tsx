import type { ReactNode } from "react";
import { Link } from "react-router";
import {
  Box,
  Button,
  Card,
  CardActionArea,
  Skeleton,
  Stack,
  Typography,
} from "@mui/material";
import Grid from "@mui/material/Grid";
import AddIcon from "@mui/icons-material/Add";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";

const GRID_SIZE = { xs: 12, sm: 6, md: 4, lg: 3 };
const MIN_HEIGHT = 240;
export const MAX_ITEMS = 3;

interface SummaryPanelProps<T> {
  id: string;
  title: string;
  allLabel: string;
  allTo: string;
  loading: boolean;
  items: T[];
  getKey: (item: T) => string | number;
  renderItem: (item: T) => ReactNode;
  createLabel?: string;
  onCreate?: () => void;
}

export default function SummaryPanel<T>({
  id,
  title,
  allLabel,
  allTo,
  loading,
  items,
  getKey,
  renderItem,
  createLabel,
  onCreate,
}: SummaryPanelProps<T>) {
  const titleId = `home-${id}-title`;

  return (
    <Box component="section" aria-labelledby={titleId}>
      <Stack
        direction="row"
        sx={{ alignItems: "center", justifyContent: "space-between", mb: 1.5 }}
      >
        <Typography id={titleId} variant="h6" component="h2">
          {title}
        </Typography>
        <Button
          component={Link}
          to={allTo}
          size="small"
          endIcon={<ArrowForwardIcon />}
        >
          {allLabel}
        </Button>
      </Stack>

      <Grid container spacing={2}>
        {loading
          ? Array.from({ length: MAX_ITEMS }, (_, index) => (
              <Grid key={index} size={GRID_SIZE}>
                <Skeleton variant="rounded" height={MIN_HEIGHT} />
              </Grid>
            ))
          : items.map((item) => (
              <Grid key={getKey(item)} size={GRID_SIZE}>
                {renderItem(item)}
              </Grid>
            ))}
        {onCreate && (
          <Grid size={GRID_SIZE}>
            <Card
              variant="outlined"
              sx={{
                height: "100%",
                minHeight: MIN_HEIGHT,
                borderStyle: "dashed",
                borderWidth: 2,
                bgcolor: "transparent",
              }}
            >
              <CardActionArea
                onClick={onCreate}
                sx={{ height: "100%", minHeight: MIN_HEIGHT }}
              >
                <Stack
                  spacing={1}
                  sx={{ alignItems: "center", color: "primary.main" }}
                >
                  <AddIcon fontSize="large" />
                  <Typography variant="subtitle2">{createLabel}</Typography>
                </Stack>
              </CardActionArea>
            </Card>
          </Grid>
        )}
      </Grid>
    </Box>
  );
}
