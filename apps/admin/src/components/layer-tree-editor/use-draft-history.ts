import { useEffect, useLayoutEffect, useRef } from "react";

import type { MapBackgroundLayer } from "../../api/layer-tree";
import { useUndo } from "../undo/undo-context";
import type { LayerTreeDraft, LayerTreeFlatNode } from "./layer-tree-model";
import type { LayerTreeSettings } from "./layer-tree-settings";

const SOURCE = "tree";

/** What the editor shows, whole: its draft or, without one, the saved tree. */
export interface LayerTreeEditorState {
  nodes: LayerTreeFlatNode[];
  settings: LayerTreeSettings;
  background: MapBackgroundLayer[];
  /** Layer ids, top first, as the draw order list shows them. */
  drawOrder: string[];
}

/** Kept with the page's stack, so it lasts while the editor is closed. */
interface Notes {
  /** The tree the steps belong to; another one starts afresh. */
  owner: string;
  /** When the saved tree they were made on was saved; undefined until loaded. */
  savedAt: string | null | undefined;
  /** The draft the editor last showed: the one a save then saved. */
  draft: LayerTreeDraft | null;
}

interface UseDraftHistoryOptions {
  /** Which tree, e.g. "map:map_1". */
  owner: string;
  /** When the saved tree shown was saved; undefined while it loads. */
  savedAt: string | null | undefined;
  /** Whether this tab made the tree's save at that time. */
  savedHere: (savedAt: string | null) => boolean;
  draft: LayerTreeDraft | null;
  onDraftChange: (draft: LayerTreeDraft | null) => void;
  /** What the editor shows now. */
  current: LayerTreeEditorState;
  /** The draft that shows a state; none when the state is the saved tree. */
  draftFor: (state: LayerTreeEditorState) => LayerTreeDraft | null;
}

/** Saving this draft creates groups; a step back to before it would again. */
const createsGroups = (draft: LayerTreeDraft | null) =>
  draft?.nodes.some((node) => node.data.isNew) ?? false;

/**
 * Puts the editor's changes in the page's undo stack, also back past the
 * saves made here: a step back to before a save is a draft again, saved like
 * any other, and a step forward to what was saved leaves nothing to save. The
 * editor's steps are dropped in another tree, after a save that created
 * groups, and when a save made elsewhere is loaded.
 */
export function useDraftHistory({
  owner,
  savedAt,
  savedHere,
  draft,
  onDraftChange,
  current,
  draftFor,
}: UseDraftHistoryOptions): {
  change: (draft: LayerTreeDraft | null) => void;
} {
  const undo = useUndo();
  const latest = useRef({ savedHere, onDraftChange, current, draftFor });
  useLayoutEffect(() => {
    latest.current = { savedHere, onDraftChange, current, draftFor };
  });

  useEffect(() => {
    if (!undo) return;
    const notes = undo.notes<Notes>(SOURCE, () => ({ owner, savedAt, draft }));
    if (notes.owner !== owner) {
      undo.drop(SOURCE);
      notes.owner = owner;
      notes.savedAt = savedAt;
    }
    // While the tree loads again there is nothing to compare; wait for it.
    if (savedAt !== undefined && notes.savedAt !== savedAt) {
      // A save made here keeps the steps, unless it created groups, which a
      // step back would create again; a step back past a save made
      // elsewhere would undo it.
      const keep =
        notes.savedAt !== undefined &&
        latest.current.savedHere(savedAt) &&
        !createsGroups(notes.draft);
      if (!keep) undo.drop(SOURCE);
      notes.savedAt = savedAt;
    }
    notes.draft = draft;
  }, [undo, owner, savedAt, draft]);

  // A state can only be put back once the saved tree is there to compare with.
  const ready = savedAt !== undefined;
  useEffect(() => {
    if (!undo || !ready) return;
    return undo.register(SOURCE, {
      capture: () => latest.current.current,
      apply: (state) =>
        latest.current.onDraftChange(
          latest.current.draftFor(state as LayerTreeEditorState),
        ),
    });
  }, [undo, ready]);

  const change = (target: LayerTreeDraft | null) => {
    if (target === draft) return;
    undo?.record(SOURCE, current);
    onDraftChange(target);
  };

  return { change };
}
