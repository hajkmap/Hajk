/**
 * Tools whose options the client reads as a list, and the key v3 keeps that
 * list under. A tool's options are an object in v3 (the admin and the per-map
 * overrides merge them as objects), so the list is wrapped in one, e.g.
 * InfoDialog's dialogs: `{ dialogs: [...] }` in the database, `[...]` to the
 * client. prisma/seed.js wraps them the same way when it reads a map file.
 */
export const LIST_OPTIONS_KEY: Readonly<Record<string, string>> = {
  infodialog: "dialogs",
};

/**
 * The list the client reads for a tool in LIST_OPTIONS_KEY. A database
 * seeded before the list was wrapped has it spread into an object
 * (`{"0": {...}, "1": {...}}`); its entries are read in key order.
 */
export function toClientListOptions(
  options: Record<string, unknown>,
  key: string
): unknown[] {
  const list = options[key];
  if (Array.isArray(list)) return list;

  return Object.keys(options)
    .filter((k) => /^\d+$/.test(k))
    .sort((a, b) => Number(a) - Number(b))
    .map((k) => options[k]);
}
