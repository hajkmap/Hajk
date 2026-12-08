import { describe, test } from "node:test";
import assert from "node:assert/strict";
import path from "path";

import {
  InvalidPathError,
  assertSafeSegment,
  resolvePathUnder,
} from "../server/apis/v3/utils/safe-path.ts";

describe("assertSafeSegment", () => {
  test("accepts plain names", () => {
    for (const name of ["a", "hajk-export.sql", "Översiktsplan 2030.dump"]) {
      assert.equal(assertSafeSegment(name), name);
    }
  });

  test("rejects anything that could change directory", () => {
    for (const name of [
      "",
      ".",
      "..",
      "../x",
      "a/b",
      "a\\b",
      "/etc",
      "a\0b",
      1,
    ]) {
      assert.throws(() => assertSafeSegment(name), InvalidPathError);
    }
  });
});

describe("resolvePathUnder", () => {
  const base = path.resolve("/tmp/hajk-base");

  test("resolves paths inside the base directory", () => {
    assert.equal(
      resolvePathUnder(base, "a", "b.txt"),
      path.join(base, "a", "b.txt")
    );
  });

  test("rejects the base itself, escapes and absolute segments", () => {
    for (const segments of [
      [],
      ["."],
      [".."],
      ["../x"],
      ["a", "../../x"],
      ["/etc/passwd"],
    ]) {
      assert.throws(
        () => resolvePathUnder(base, ...segments),
        InvalidPathError
      );
    }
  });

  test("does not treat a sibling with the same prefix as inside", () => {
    assert.throws(
      () => resolvePathUnder(base, "../hajk-base-secret/x"),
      InvalidPathError
    );
  });
});
