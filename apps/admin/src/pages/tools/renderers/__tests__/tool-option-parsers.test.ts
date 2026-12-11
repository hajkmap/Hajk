import { describe, it, expect } from "vitest";
import { searchSourcesOf, toolLayersOf } from "../tool-option-parsers";

describe("toolLayersOf", () => {
  it("reads layers with their groups, and bare ids from old configs", () => {
    expect(
      toolLayersOf([
        { id: "a", visibleForGroups: ["g1"] },
        { id: 7 },
        "b",
        null,
        { visibleForGroups: [] },
      ]),
    ).toEqual([
      { id: "a", visibleForGroups: ["g1"] },
      { id: "7", visibleForGroups: [] },
      { id: "b", visibleForGroups: [] },
    ]);
  });

  it("gives no layers for a missing option", () => {
    expect(toolLayersOf(undefined)).toEqual([]);
  });
});

describe("searchSourcesOf", () => {
  it("reads the ids as text and skips anything else", () => {
    expect(searchSourcesOf(["a", 12, { id: "x" }, null])).toEqual(["a", "12"]);
    expect(searchSourcesOf(undefined)).toEqual([]);
  });
});
