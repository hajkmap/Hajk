import { IconButton, Tooltip } from "@mui/material";
import StarIcon from "@mui/icons-material/Star";
import StarBorderIcon from "@mui/icons-material/StarBorder";
import { useTranslation } from "react-i18next";
import { useFavorites } from "../hooks/use-favorites";
import type { FavoriteType } from "../store/use-favorites-store";

interface FavoriteButtonProps {
  type: FavoriteType;
  id: string | number;
}

export default function FavoriteButton({ type, id }: FavoriteButtonProps) {
  const { t } = useTranslation();
  const { isFavorite, toggleFavorite } = useFavorites(type);
  const favorite = isFavorite(id);
  const label = favorite
    ? t("common.removeFromFavorites")
    : t("common.addToFavorites");

  return (
    <Tooltip title={label}>
      <IconButton
        aria-label={label}
        aria-pressed={favorite}
        size="small"
        onClick={() => toggleFavorite(id)}
        sx={{ color: favorite ? "warning.main" : "text.secondary" }}
      >
        {favorite ? (
          <StarIcon fontSize="small" />
        ) : (
          <StarBorderIcon fontSize="small" />
        )}
      </IconButton>
    </Tooltip>
  );
}
