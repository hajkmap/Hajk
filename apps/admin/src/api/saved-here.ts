// The times this tab saved each item (its fields or its layer tree), so a
// page can keep its undo steps across its own saves and drop them on anyone
// else's.
const savedHere = new Map<string, Set<string>>();

export const markSavedHere = (
  key: string,
  savedAt: string | null | undefined,
) => {
  if (!savedAt) return;
  const times = savedHere.get(key) ?? new Set<string>();
  times.add(savedAt);
  savedHere.set(key, times);
};

/** Whether this tab made the item's save at that time. */
export const isSavedHere = (key: string, savedAt: string) =>
  savedHere.get(key)?.has(savedAt) ?? false;
