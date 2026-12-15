// Loads the distinct values of one attribute a page at a time.
//
// The server returns objects sorted by the attribute, and each page asks only
// for values after the last one already found. New values therefore always
// end up at the bottom of the list, and a short page proves that every value
// has been found. If the server can't sort or compare the attribute, it falls
// back to plain paging through all objects.

import { combineCqlFilters } from "utils/cqlFilter";
import { NULL_VALUE, isNullCql, valuesAfterCql } from "./cqlRows";
import {
  VALUE_PAGE_SIZE,
  compareDisplayText,
  fetchFieldValuePage,
} from "./wfsRequests";

// Short lists are loaded to the end without the user having to scroll.
const AUTO_LOAD_MAX_VALUES = 200;
// A page of 500 objects may hold only a few new values when many objects
// share a value, so keep loading until at least this many new ones are found.
const MIN_NEW_VALUES = 100;

// "Ladda alla" uses bigger pages, so fewer round trips are needed.
const LOAD_ALL_PAGE_SIZE = 5000;
const LOAD_ALL_MAX_PAGES = 1000;

export const AUTO_LOAD_PAGES = 10;

export const EMPTY_VALUE_STATE = {
  values: [],
  hasNull: false,
  mode: "sorted",
  lastValue: null,
  nextIndex: 0,
  total: null,
  done: false,
  loading: false,
  firstId: null,
};

function appendValues(current, incoming) {
  const seen = new Set(current);
  const added = incoming.filter((value) => {
    if (value === NULL_VALUE || seen.has(value)) return false;
    seen.add(value);
    return true;
  });
  return added.length ? [...current, ...added] : current;
}

async function checkHasNull(layer, field, baseCql) {
  const page = await fetchFieldValuePage(
    layer,
    field,
    combineCqlFilters(baseCql, isNullCql(field)),
    { count: 1 }
  );
  return page.count > 0;
}

async function loadSortedPage(layer, field, kind, baseCql, state, count) {
  const after = valuesAfterCql(field, state.lastValue, kind);
  if (after === null) return null;
  const [page, hasNull] = await Promise.all([
    fetchFieldValuePage(layer, field, combineCqlFilters(baseCql, after), {
      sorted: true,
      count,
    }),
    state.values.length || state.lastValue !== null
      ? state.hasNull
      : checkHasNull(layer, field, baseCql),
  ]);
  if (page.failed) return null;
  // Guard against a server that ignores sortBy or the filter.
  if (page.count > 0 && page.lastValue === state.lastValue) return null;
  return {
    ...state,
    values: appendValues(state.values, page.values),
    hasNull,
    lastValue: page.count ? page.lastValue : state.lastValue,
    done: page.done,
    loading: false,
  };
}

async function loadOffsetPage(layer, field, baseCql, state, count) {
  const startIndex = state.mode === "offset" ? state.nextIndex : 0;
  const page = await fetchFieldValuePage(layer, field, baseCql, {
    startIndex,
    count,
  });
  if (page.failed) return { ...state, done: true, loading: false };
  const repeated =
    startIndex > 0 && page.firstId && page.firstId === state.firstId;
  return {
    ...state,
    // Objects come in no particular order here, so keep the list sorted.
    values: [...appendValues(state.values, page.values)].sort(
      compareDisplayText
    ),
    hasNull: state.hasNull || page.values.includes(NULL_VALUE),
    mode: "offset",
    nextIndex: startIndex + page.count,
    total: page.total ?? state.total,
    done: page.done || repeated || page.count === 0,
    firstId: page.firstId || state.firstId,
    loading: false,
  };
}

/**
 * Fetch the next page and return the new state for the field.
 */
export async function loadNextValuePage(
  layer,
  field,
  kind,
  baseCql,
  state,
  count = VALUE_PAGE_SIZE
) {
  if (state.mode === "sorted") {
    const next = await loadSortedPage(
      layer,
      field,
      kind,
      baseCql,
      state,
      count
    );
    if (next) return next;
  }
  return loadOffsetPage(layer, field, baseCql, state, count);
}

/**
 * Load pages in a row until enough new values have been found, the values run
 * out or `maxPages` is reached. With `loadAll`, larger pages are fetched until
 * every value has been found. `onState` receives every intermediate state;
 * `loading` is true on all but the last one.
 */
export function loadValuePages({
  layer,
  field,
  kind,
  baseCql,
  state,
  maxPages,
  loadAll = false,
  isCurrent,
  onState,
  onFinished,
}) {
  const startCount = state.values.length;
  const count = loadAll ? LOAD_ALL_PAGE_SIZE : VALUE_PAGE_SIZE;
  const pageLimit = loadAll ? LOAD_ALL_MAX_PAGES : maxPages;
  const step = (current, pagesLeft) =>
    loadNextValuePage(layer, field, kind, baseCql, current, count).then(
      (next) => {
        if (!isCurrent()) return;
        const keepGoing =
          !next.done &&
          pagesLeft > 1 &&
          (loadAll ||
            next.values.length < AUTO_LOAD_MAX_VALUES ||
            next.values.length - startCount < MIN_NEW_VALUES);
        onState({
          ...next,
          loading: keepGoing,
          loadingAll: keepGoing && loadAll,
        });
        if (keepGoing) return step(next, pagesLeft - 1);
        onFinished();
      }
    );
  return step(state, pageLimit);
}

/**
 * The values to show in the list: in the server's order, with [null] last.
 */
export function valueList(state) {
  return state.hasNull ? [...state.values, NULL_VALUE] : state.values;
}

export function describeValueState(state) {
  const count = valueList(state).length;
  const noun = count === 1 ? "värde" : "värden";
  if (state.done) return `Alla ${count} ${noun} hämtade`;
  if (state.loadingAll)
    return `Hämtar alla värden... ${count} ${noun} hittills`;
  if (
    state.mode === "offset" &&
    Number.isFinite(state.total) &&
    state.nextIndex > 0
  ) {
    return `${count} ${noun} hittade (${state.nextIndex} av ${state.total} objekt genomsökta)`;
  }
  return `${count} ${noun} hämtade, fler kan finnas`;
}
