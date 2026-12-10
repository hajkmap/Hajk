import { describe, test } from "node:test";
import assert from "node:assert/strict";

import { toClientListOptions } from "../server/apis/v3/utils/tool-list-options.ts";

describe("toClientListOptions", () => {
  test("returns the list kept under its key", () => {
    const dialogs = [{ name: "help" }, { name: "news" }];
    assert.deepEqual(toClientListOptions({ dialogs }, "dialogs"), dialogs);
  });

  test("reads a list spread into an object (older seed) in key order", () => {
    const options = {
      "10": { name: "c" },
      "0": { name: "a" },
      "1": { name: "b" },
      target: "right",
    };
    assert.deepEqual(toClientListOptions(options, "dialogs"), [
      { name: "a" },
      { name: "b" },
      { name: "c" },
    ]);
  });

  test("gives an empty list when there is none", () => {
    assert.deepEqual(toClientListOptions({}, "dialogs"), []);
  });
});
