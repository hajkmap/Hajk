import { useEffect, useLayoutEffect, useRef } from "react";
import type { FieldValues, Path, UseFormReturn } from "react-hook-form";
import {
  changedPaths,
  cloneValue,
  valuesEqual,
  withoutPaths,
  withPathsFrom,
} from "../../lib/undo/values";
import { isTextField } from "./keys";
import type { UndoControls } from "./use-undo-stack";

const SOURCE = "form";

// Like a new `values` prop, but against the loaded defaults, so isDirty and
// Spara still compare with what is saved.
const KEEP = {
  keepDefaultValues: true,
  keepErrors: true,
  keepTouched: true,
  keepIsSubmitted: true,
  keepSubmitCount: true,
  keepFieldsRef: true,
} as const;

interface Options {
  /** When the loaded item was saved (its lastSavedDate). */
  savedAt: string | null | undefined;
  /** Whether this tab made the save at that time. */
  savedHere: (savedAt: string) => boolean;
  /**
   * Where in the values the fields with a history of their own are. A change
   * to them alone is no step, and a step put back leaves them as they are.
   */
  outside?: (values: FieldValues) => string[][];
}

/**
 * Puts a react-hook-form form in an undo stack. A load (reset, or a new
 * `values` prop) is no step; it drops the form's steps only when someone
 * else saved the item and the values differ.
 */
export function useFormHistory<T extends FieldValues>(
  form: UseFormReturn<T>,
  undo: UndoControls,
  { savedAt, savedHere, outside }: Options,
) {
  const latest = useRef({ savedAt, savedHere, outside });
  useLayoutEffect(() => {
    latest.current = { savedAt, savedHere, outside };
  });
  const { subscribe, getValues, reset, trigger, control } = form;

  useEffect(() => {
    let image: unknown = cloneValue(getValues());
    let defaults: unknown = control._defaultValues;
    let loadedAt = latest.current.savedAt ?? null;
    let loading = false;

    const pathsOutside = (values: unknown) =>
      latest.current.outside?.(values as FieldValues) ?? [];
    /** The values as the stack sees them. */
    const seen = (values: unknown) => {
      const paths = pathsOutside(values);
      return paths.length > 0 ? withoutPaths(values, paths) : values;
    };

    const unregister = undo.register(SOURCE, {
      capture: () => cloneValue(getValues()),
      apply: (state) => {
        const current = getValues();
        const paths = pathsOutside(current);
        const next =
          paths.length > 0 ? withPathsFrom(state, current, paths) : state;
        const changed = changedPaths(current, next);
        reset(cloneValue(next) as T, KEEP);
        image = cloneValue(next);
        if (changed.length > 0) void trigger(changed as Path<T>[]);
      },
    });

    const unsubscribe = subscribe({
      formState: { values: true },
      callback: ({ name, defaultValues }) => {
        if (defaultValues !== defaults) {
          defaults = defaultValues;
          const at = latest.current.savedAt ?? null;
          const foreign =
            at !== loadedAt && !(at !== null && latest.current.savedHere(at));
          const before = image;
          loadedAt = at;
          loading = true;
          // The rest of the tick belongs to the load.
          queueMicrotask(() => {
            loading = false;
            image = cloneValue(getValues());
            if (foreign && !valuesEqual(image, before)) undo.drop(SOURCE);
          });
        }
        const values = getValues();
        if (loading || undo.isApplying()) {
          image = cloneValue(values);
          return;
        }
        if (valuesEqual(values, image)) return;
        if (valuesEqual(seen(values), seen(image))) {
          image = cloneValue(values);
          return;
        }
        const typing =
          name !== undefined && isTextField(document.activeElement);
        undo.record(SOURCE, image, typing ? `${SOURCE}:${name}` : undefined);
        image = cloneValue(values);
      },
    });

    return () => {
      unsubscribe();
      unregister();
    };
  }, [undo, subscribe, getValues, reset, trigger, control]);
}
