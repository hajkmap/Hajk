import { useEffect, useLayoutEffect, useRef } from "react";
import type { UndoControls } from "./use-undo-stack";

interface SourceIo<T> {
  /** The state as it is now, whole. */
  capture: () => T;
  /** Puts a recorded state back. */
  apply: (state: T) => void;
}

/**
 * Makes a piece of a page's own state a source in an undo stack. The page
 * records the state from before each change itself, with `undo.record`.
 */
export function useUndoSource<T>(
  undo: UndoControls | null,
  source: string,
  io: SourceIo<T>,
) {
  const latest = useRef(io);
  useLayoutEffect(() => {
    latest.current = io;
  });

  useEffect(() => {
    if (!undo) return;
    return undo.register(source, {
      capture: () => latest.current.capture(),
      apply: (state) => latest.current.apply(state as T),
    });
  }, [undo, source]);
}
