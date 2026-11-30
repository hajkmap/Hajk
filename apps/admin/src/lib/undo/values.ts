const isPlainObject = (value: unknown): value is Record<string, unknown> => {
  if (value === null || typeof value !== "object") return false;
  const proto = Object.getPrototypeOf(value) as unknown;
  return proto === Object.prototype || proto === null;
};

/** Deep copy of plain objects, arrays and dates; anything else is shared. */
export function cloneValue<T>(value: T): T {
  if (Array.isArray(value)) return value.map(cloneValue) as T;
  if (value instanceof Date) return new Date(value.getTime()) as T;
  if (!isPlainObject(value)) return value;
  const copy: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) copy[key] = cloneValue(item);
  return copy as T;
}

const definedKeys = (value: Record<string, unknown>) =>
  Object.keys(value).filter((key) => value[key] !== undefined);

/** Deep equality, where a key holding undefined counts as missing. */
export function valuesEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (a instanceof Date && b instanceof Date) {
    return a.getTime() === b.getTime();
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    return (
      a.length === b.length && a.every((item, i) => valuesEqual(item, b[i]))
    );
  }
  if (isPlainObject(a) && isPlainObject(b)) {
    const keys = definedKeys(a);
    return (
      keys.length === definedKeys(b).length &&
      keys.every((key) => valuesEqual(a[key], b[key]))
    );
  }
  return false;
}

/**
 * The dotted paths where two values differ, as deep as both sides are plain
 * objects or arrays of the same length.
 */
export function changedPaths(a: unknown, b: unknown, path = ""): string[] {
  if (valuesEqual(a, b)) return [];
  const join = (key: string) => (path ? `${path}.${key}` : key);
  if (Array.isArray(a) && Array.isArray(b) && a.length === b.length) {
    return a.flatMap((item, i) => changedPaths(item, b[i], join(String(i))));
  }
  if (isPlainObject(a) && isPlainObject(b)) {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    return [...keys].flatMap((key) => changedPaths(a[key], b[key], join(key)));
  }
  return path ? [path] : [];
}

const at = (value: unknown, key: string): unknown =>
  isPlainObject(value) ? value[key] : undefined;

/** A copy of `value` without what lies at `paths`. */
export function withoutPaths<T>(value: T, paths: string[][]): T {
  const copy = cloneValue(value);
  for (const path of paths) {
    const parent = path.slice(0, -1).reduce<unknown>(at, copy);
    if (isPlainObject(parent)) delete parent[path[path.length - 1]];
  }
  return copy;
}

/** A copy of `target` with what lies at `paths` taken from `source`. */
export function withPathsFrom<T>(
  target: T,
  source: unknown,
  paths: string[][],
): T {
  const copy = cloneValue(target);
  for (const path of paths) {
    let parent: unknown = copy;
    for (const key of path.slice(0, -1)) {
      if (!isPlainObject(parent)) break;
      if (!isPlainObject(parent[key])) parent[key] = {};
      parent = parent[key];
    }
    if (isPlainObject(parent)) {
      parent[path[path.length - 1]] = cloneValue(path.reduce(at, source));
    }
  }
  return copy;
}
