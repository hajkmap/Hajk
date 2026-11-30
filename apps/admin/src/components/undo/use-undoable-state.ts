import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { useUndoSource } from "./use-undo-source";
import type { UndoControls } from "./use-undo-stack";

/**
 * Like useState, for state kept beside a form: a value set with `change` is
 * a step in the undo stack. `set` sets one that is not, such as a loaded one.
 */
export function useUndoableState<T>(
  undo: UndoControls | null,
  source: string,
  initial: T | (() => T),
) {
  const [value, set] = useState(initial);
  const latest = useRef(value);
  useLayoutEffect(() => {
    latest.current = value;
  });
  useUndoSource<T>(undo, source, { capture: () => latest.current, apply: set });

  const change = useCallback(
    (next: T) => {
      if (Object.is(next, latest.current)) return;
      undo?.record(source, latest.current);
      set(next);
    },
    [undo, source],
  );

  return [value, change, set] as const;
}
