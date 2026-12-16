import { useMemo } from "react";
import useFavoritesStore, {
  type FavoriteType,
} from "../store/use-favorites-store";

export function favoriteRank(
  item: { id: string | number },
  isFavorite: (id: string | number) => boolean,
): number {
  return isFavorite(item.id) ? 0 : 1;
}

export function useFavorites(type: FavoriteType) {
  const ids = useFavoritesStore((state) => state.favorites[type]);
  const toggle = useFavoritesStore((state) => state.toggleFavorite);

  return useMemo(() => {
    const favoriteIds = new Set(ids);
    return {
      favoriteIds,
      isFavorite: (id: string | number) => favoriteIds.has(String(id)),
      toggleFavorite: (id: string | number) => toggle(type, String(id)),
    };
  }, [ids, type, toggle]);
}
