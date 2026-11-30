import type { UndoDirection } from "../../lib/undo/undo-stack";

const TEXT_INPUT_TYPES = new Set([
  "text",
  "number",
  "search",
  "email",
  "url",
  "tel",
  "password",
  "date",
  "datetime-local",
  "month",
  "time",
  "week",
]);

/** Fields that keep the browser's own undo while they have focus. */
export function isTextField(element: EventTarget | null) {
  if (!(element instanceof HTMLElement)) return false;
  if (element.isContentEditable || element instanceof HTMLTextAreaElement) {
    return true;
  }
  return (
    element instanceof HTMLInputElement && TEXT_INPUT_TYPES.has(element.type)
  );
}

/** Ctrl+Z undoes; Ctrl+Y and Ctrl+Shift+Z redo. Cmd counts as Ctrl. */
export function undoDirection(event: KeyboardEvent): UndoDirection | null {
  if (!(event.ctrlKey || event.metaKey) || event.altKey) return null;
  const key = event.key.toLowerCase();
  if (key === "z") return event.shiftKey ? "redo" : "undo";
  if (key === "y" && !event.shiftKey) return "redo";
  return null;
}
