import { create } from "zustand";

export const FAVORITES_LS_KEY = "adminFavorites";

export const FAVORITE_TYPES = ["maps", "services", "layers", "groups"] as const;

export type FavoriteType = (typeof FAVORITE_TYPES)[number];

export type Favorites = Record<FavoriteType, string[]>;

function readFavorites(): Favorites {
  let stored: unknown;
  try {
    stored = JSON.parse(localStorage.getItem(FAVORITES_LS_KEY) ?? "null");
  } catch {
    stored = null;
  }
  const record =
    stored && typeof stored === "object"
      ? (stored as Record<string, unknown>)
      : {};

  return Object.fromEntries(
    FAVORITE_TYPES.map((type) => {
      const ids = record[type];
      return [
        type,
        Array.isArray(ids)
          ? ids.filter((id): id is string => typeof id === "string")
          : [],
      ];
    }),
  ) as Favorites;
}

function saveFavorites(favorites: Favorites) {
  try {
    localStorage.setItem(FAVORITES_LS_KEY, JSON.stringify(favorites));
  } catch (error) {
    console.warn("Failed to save favorites:", error);
  }
}

interface FavoritesState {
  favorites: Favorites;
  toggleFavorite: (type: FavoriteType, id: string) => void;
}

const useFavoritesStore = create<FavoritesState>((set) => ({
  favorites: readFavorites(),

  toggleFavorite: (type, id) => {
    const favorites = readFavorites();
    const ids = favorites[type];
    const next: Favorites = {
      ...favorites,
      [type]: ids.includes(id)
        ? ids.filter((favoriteId) => favoriteId !== id)
        : [...ids, id],
    };
    saveFavorites(next);
    set({ favorites: next });
  },
}));

window.addEventListener("storage", (event) => {
  if (event.key === FAVORITES_LS_KEY || event.key === null) {
    useFavoritesStore.setState({ favorites: readFavorites() });
  }
});

export default useFavoritesStore;
