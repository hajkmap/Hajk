import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from "react";
import {
  UndoStack,
  type UndoDirection,
  type UndoState,
  type UndoStep,
  type UndoTarget,
} from "../../lib/undo/undo-stack";
import { isTextField, undoDirection } from "./keys";

export interface UndoSource {
  capture: () => unknown;
  apply: (state: unknown) => void;
}

export interface UndoControls {
  /** Adds a source to the stack; returns the function that removes it. */
  register: (source: string, io: UndoSource) => () => void;
  /** Records a source's state from before a change. */
  record: (source: string, state: unknown, group?: string) => void;
  drop: (source: string) => void;
  /** A source's own notes, kept with the stack while the source is unmounted. */
  notes: <T extends object>(source: string, create: () => T) => T;
  /** True while a step is being put back; sources record nothing then. */
  isApplying: () => boolean;
  undo: () => void;
  redo: () => void;
  subscribe: (listener: () => void) => () => void;
  getState: () => UndoState;
}

interface Options {
  /** The open item. Another item starts an empty stack. */
  itemKey: string | undefined;
  /** Where the page is now, for example its tab. */
  place?: string;
  /** Shows a place, so a step is put back where it was made. */
  onReveal?: (place: string) => void;
  /** Turns the buttons and keys off, for example while the page saves. */
  disabled?: boolean;
  /**
   * The dialog a stack of its own belongs to: it takes the keys pressed in
   * there. Without one the stack is the page's.
   */
  scope?: RefObject<HTMLElement | null>;
}

/** The undo stack of one open item: a page, or a dialog with its own. */
export function useUndoStack({
  itemKey,
  place,
  onReveal,
  disabled = false,
  scope,
}: Options): UndoControls {
  const [stack] = useState(() => new UndoStack());
  const sources = useRef(new Map<string, UndoSource>());
  const notes = useRef(new Map<string, object>());
  const applying = useRef(false);
  const [waiting, setWaiting] = useState<{
    direction: UndoDirection;
    step: UndoStep;
    from: string | undefined;
  } | null>(null);
  const latest = useRef({ place, onReveal, disabled });
  useLayoutEffect(() => {
    latest.current = { place, onReveal, disabled };
  });

  useEffect(() => {
    stack.clear();
    notes.current.clear();
    applying.current = false;
    setWaiting(null);
  }, [stack, itemKey]);

  const apply = useCallback(
    (direction: UndoDirection, step: UndoStep) => {
      for (const { source } of step.parts) {
        if (!sources.current.has(source)) stack.drop(source);
      }
      const target: UndoTarget = {
        capture: (source) => sources.current.get(source)?.capture(),
        apply: (source, state) => sources.current.get(source)?.apply(state),
      };
      if (stack.next(direction) === step) {
        if (direction === "undo") stack.undo(target);
        else stack.redo(target);
      }
      applying.current = false;
    },
    [stack],
  );

  const go = useCallback(
    (direction: UndoDirection) => {
      if (latest.current.disabled || applying.current) return;
      const step = stack.next(direction);
      if (!step) return;
      applying.current = true;
      const { place: here, onReveal: reveal } = latest.current;
      if (reveal && step.place !== undefined && step.place !== here) {
        setWaiting({ direction, step, from: here });
        reveal(step.place);
        return;
      }
      apply(direction, step);
    },
    [stack, apply],
  );

  // Sources on the revealed place register in their own effects, which run
  // before this one.
  useEffect(() => {
    if (!waiting) return;
    if (place === waiting.step.place) {
      setWaiting(null);
      apply(waiting.direction, waiting.step);
    } else if (place !== waiting.from) {
      setWaiting(null);
      applying.current = false;
    }
  }, [waiting, place, apply]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const direction = undoDirection(event);
      if (!direction || event.defaultPrevented) return;
      const element = event.target instanceof Element ? event.target : null;
      if (isTextField(element)) return;
      // The page's stack leaves what lies above the page alone.
      const ours = scope
        ? (scope.current?.contains(element) ?? false)
        : !element?.closest("[role='dialog'], [role='menu'], [role='listbox']");
      if (!ours) return;
      event.preventDefault();
      go(direction);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [go, scope]);

  return useMemo(
    () => ({
      register: (source, io) => {
        sources.current.set(source, io);
        return () => {
          if (sources.current.get(source) === io) {
            sources.current.delete(source);
          }
        };
      },
      record: (source, state, group) => {
        if (applying.current) return;
        stack.record(source, state, { group, place: latest.current.place });
      },
      drop: (source) => stack.drop(source),
      notes: <T extends object>(source: string, create: () => T) => {
        let value = notes.current.get(source);
        if (!value) {
          value = create();
          notes.current.set(source, value);
        }
        return value as T;
      },
      isApplying: () => applying.current,
      undo: () => go("undo"),
      redo: () => go("redo"),
      subscribe: stack.subscribe,
      getState: stack.getState,
    }),
    [stack, go],
  );
}
