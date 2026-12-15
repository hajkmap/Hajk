import { FIELD_KINDS, TEXT_MATCH_OPERATORS } from "./cqlRows";

export const ellipsisTextSx = {
  display: "block",
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
  minWidth: 0,
  maxWidth: "100%",
};

export const ellipsisSelectSx = {
  "& .MuiSelect-select": ellipsisTextSx,
};

/**
 * Which kind of value input a row needs: "list" (values from the database),
 * "text", "date" or "boolean".
 */
export function valueInputType(row, kind, mode) {
  if (kind === FIELD_KINDS.DATE) return "date";
  if (kind === FIELD_KINDS.BOOLEAN) return "boolean";
  if (TEXT_MATCH_OPERATORS.has(row.operator)) return "text";
  return mode === "text" ? "text" : "list";
}
