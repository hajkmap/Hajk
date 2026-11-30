import { createContext, useContext, type ReactNode } from "react";
import type { UndoControls } from "./use-undo-stack";

const UndoContext = createContext<UndoControls | null>(null);

/** Gives the parts of a page the page's undo stack. */
export function UndoProvider({
  value,
  children,
}: {
  value: UndoControls;
  children: ReactNode;
}) {
  return <UndoContext.Provider value={value}>{children}</UndoContext.Provider>;
}

/** The nearest undo stack, or null outside one. */
export const useUndo = () => useContext(UndoContext);
