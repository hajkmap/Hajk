import { useState } from "react";
import { Link as RouterLink } from "react-router";
import {
  Box,
  Card,
  CardActionArea,
  Collapse,
  IconButton,
  Skeleton,
  Stack,
  Typography,
} from "@mui/material";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import ExpandLessIcon from "@mui/icons-material/ExpandLess";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import { useTranslation } from "react-i18next";

export interface OverviewItem {
  title: string;
  count: number;
  to: string;
  loading?: boolean;
}

export default function OverviewPanel({ items }: { items: OverviewItem[] }) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(true);

  return (
    <Card
      component="section"
      variant="outlined"
      aria-labelledby="home-overview-title"
    >
      <Stack
        direction="row"
        sx={{
          alignItems: "center",
          justifyContent: "space-between",
          px: 2,
          py: 1,
        }}
      >
        <Typography id="home-overview-title" variant="h6" component="h2">
          {t("home.overview")}
        </Typography>
        <IconButton
          aria-label={t("home.toggleOverview")}
          aria-expanded={expanded}
          aria-controls="home-overview-content"
          onClick={() => setExpanded((value) => !value)}
        >
          {expanded ? <ExpandLessIcon /> : <ExpandMoreIcon />}
        </IconButton>
      </Stack>

      <Collapse in={expanded} id="home-overview-content">
        <Box
          component="ul"
          sx={{
            listStyle: "none",
            m: 0,
            p: 0,
            borderTop: 1,
            borderColor: "divider",
            display: "grid",
            gridTemplateColumns: {
              xs: "repeat(2, 1fr)",
              sm: "repeat(3, 1fr)",
              md: `repeat(${items.length}, 1fr)`,
            },
          }}
        >
          {items.map((item) => (
            <li key={item.to}>
              <CardActionArea
                component={RouterLink}
                to={item.to}
                sx={{
                  height: "100%",
                  px: 2,
                  py: 1.5,
                  "& .overview-arrow": { color: "text.disabled" },
                  "&:hover .overview-arrow, &.Mui-focusVisible .overview-arrow":
                    {
                      color: "primary.main",
                    },
                }}
              >
                <Typography
                  variant="caption"
                  color="text.secondary"
                  component="p"
                  noWrap
                >
                  {item.title}
                </Typography>
                <Stack
                  direction="row"
                  sx={{ alignItems: "center", justifyContent: "space-between" }}
                >
                  {item.loading ? (
                    <Skeleton variant="text" width={40} height={32} />
                  ) : (
                    <Typography variant="h5" component="p">
                      {item.count}
                    </Typography>
                  )}
                  <ArrowForwardIcon
                    className="overview-arrow"
                    fontSize="small"
                    aria-hidden
                  />
                </Stack>
              </CardActionArea>
            </li>
          ))}
        </Box>
      </Collapse>
    </Card>
  );
}
