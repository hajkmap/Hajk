import { describe, test } from "node:test";
import assert from "node:assert/strict";

import { layerIdsNamedByTools } from "../server/apis/v3/utils/tool-layer-refs.ts";

describe("layerIdsNamedByTools", () => {
  test("collects search and editing layers from the tools that name them", () => {
    const tools = [
      { type: "search", options: { layers: [{ id: "s1" }, { id: "s2" }] } },
      { type: "edit", options: { activeServices: [{ id: "e1" }, "e2"] } },
      { type: "attributeeditor", options: { activeServices: [{ id: "e2" }] } },
      { type: "collector", options: { serviceId: "e3" } },
      { type: "layercomparer", options: { chosenLayers: [{ id: "d1" }] } },
    ];
    assert.deepEqual(layerIdsNamedByTools(tools), {
      search: ["s1", "s2"],
      editing: ["e1", "e2", "e3"],
    });
  });

  test("ignores missing or empty options and other spellings of the type", () => {
    const tools = [
      { type: "search", options: {} },
      { type: "collector", options: { serviceId: "" } },
      { type: "AttributeEditor", options: { activeServices: [{ id: "e1" }] } },
      { type: "infodialog", options: [{ name: "help" }] },
    ];
    assert.deepEqual(layerIdsNamedByTools(tools), {
      search: [],
      editing: ["e1"],
    });
  });
});
