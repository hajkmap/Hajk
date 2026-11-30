/** A source's whole state before a change (in a redo step: after it). */
export interface UndoPart {
  source: string;
  state: unknown;
}

export interface UndoStep {
  parts: UndoPart[];
  /** Set only on a step with one source and one group; such steps merge. */
  group?: string;
  /** Where the change was made, for example a tab. */
  place?: string;
  at: number;
}

export interface UndoTarget {
  capture: (source: string) => unknown;
  apply: (source: string, state: unknown) => void;
}

export interface UndoState {
  canUndo: boolean;
  canRedo: boolean;
}

export type UndoDirection = "undo" | "redo";

export const MERGE_MS = 1000;
export const LIMIT = 200;

interface Tick {
  parts: UndoPart[];
  groups: Set<string | undefined>;
  place?: string;
}

/**
 * The undo history of everything edited on a page. All that is recorded in
 * one tick becomes one step, so a handler that writes several fields is
 * undone at once. Changes from one source in the same group, less than
 * MERGE_MS apart, merge into one step (typing in a field).
 */
export class UndoStack {
  private past: UndoStep[] = [];
  private future: UndoStep[] = [];
  private tick: Tick | null = null;
  private mergeable = false;
  private listeners = new Set<() => void>();
  private state: UndoState = { canUndo: false, canRedo: false };

  constructor(
    private readonly now: () => number = Date.now,
    private readonly defer: (task: () => void) => void = (task) =>
      queueMicrotask(task),
  ) {}

  /** Records a source's state from before a change. */
  record(
    source: string,
    state: unknown,
    options: { group?: string; place?: string } = {},
  ) {
    if (!this.tick) {
      this.tick = { parts: [], groups: new Set(), place: options.place };
      this.defer(() => this.flush());
    }
    if (!this.tick.parts.some((part) => part.source === source)) {
      this.tick.parts.push({ source, state });
    }
    this.tick.groups.add(options.group);
  }

  /** Makes a step of what this tick recorded. Runs by itself after the tick. */
  flush() {
    const tick = this.tick;
    this.tick = null;
    if (!tick || tick.parts.length === 0) return;
    const group =
      tick.parts.length === 1 && tick.groups.size === 1
        ? [...tick.groups][0]
        : undefined;
    const top = this.past[this.past.length - 1];
    const at = this.now();
    if (
      this.mergeable &&
      group !== undefined &&
      top?.group === group &&
      top.parts[0].source === tick.parts[0].source &&
      at - top.at < MERGE_MS
    ) {
      top.at = at;
    } else {
      this.past.push({ parts: tick.parts, group, place: tick.place, at });
      if (this.past.length > LIMIT) this.past.shift();
      this.mergeable = true;
    }
    this.future = [];
    this.changed();
  }

  /** The step that undo (or redo) would take next. */
  next(direction: UndoDirection): UndoStep | undefined {
    this.flush();
    const steps = direction === "undo" ? this.past : this.future;
    return steps[steps.length - 1];
  }

  undo(target: UndoTarget) {
    return this.move(this.past, this.future, target);
  }

  redo(target: UndoTarget) {
    return this.move(this.future, this.past, target);
  }

  /** Removes a source from every step, and the steps left without parts. */
  drop(source: string) {
    if (this.tick) {
      this.tick.parts = this.tick.parts.filter((p) => p.source !== source);
    }
    const without = (steps: UndoStep[]) => {
      for (const step of steps) {
        step.parts = step.parts.filter((part) => part.source !== source);
      }
      return steps.filter((step) => step.parts.length > 0);
    };
    this.past = without(this.past);
    this.future = without(this.future);
    this.mergeable = false;
    this.changed();
  }

  clear() {
    this.past = [];
    this.future = [];
    this.tick = null;
    this.mergeable = false;
    this.changed();
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getState = () => this.state;

  private move(from: UndoStep[], to: UndoStep[], target: UndoTarget) {
    this.flush();
    const step = from.pop();
    if (!step) return false;
    to.push({
      ...step,
      parts: step.parts.map(({ source }) => ({
        source,
        state: target.capture(source),
      })),
    });
    for (const part of step.parts) target.apply(part.source, part.state);
    this.mergeable = false;
    this.changed();
    return true;
  }

  private changed() {
    const canUndo = this.past.length > 0;
    const canRedo = this.future.length > 0;
    if (canUndo !== this.state.canUndo || canRedo !== this.state.canRedo) {
      this.state = { canUndo, canRedo };
    }
    for (const listener of this.listeners) listener();
  }
}
