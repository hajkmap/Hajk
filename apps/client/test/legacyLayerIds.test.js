import { describe, test, beforeEach } from "node:test";
import assert from "node:assert/strict";

import {
  resolveGroupLayers,
  resolveGroupLayersParam,
  resolveLayerId,
  resolveLayersParam,
  setLegacyLayerIds,
} from "../src/utils/legacyLayerIds.js";

// Run with: npm test

describe("legacyLayerIds", () => {
  beforeEach(() => setLegacyLayerIds({ 841: "cmxnew841", abc: "cmxabc" }));

  test("resolves old ids, and keeps ids the table doesn't have", () => {
    assert.equal(resolveLayerId("841"), "cmxnew841");
    assert.equal(resolveLayerId(841), "cmxnew841");
    assert.equal(resolveLayerId("cmxother"), "cmxother");
  });

  test("resolves the layer part of a sublayer address", () => {
    assert.equal(resolveLayerId("abc:roads"), "cmxabc:roads");
    assert.equal(resolveLayerId("zzz:roads"), "zzz:roads");
  });

  test("resolves the l parameter, keeping the label suffix", () => {
    assert.equal(
      resolveLayersParam("841,abc_l,cmxother"),
      "cmxnew841,cmxabc_l,cmxother"
    );
    assert.equal(resolveLayersParam(null), null);
  });

  test("resolves the keys of the gl parameter", () => {
    assert.deepEqual(resolveGroupLayers({ abc: "a,b", x: "c" }), {
      cmxabc: "a,b",
      x: "c",
    });
    assert.equal(resolveGroupLayersParam('{"abc":"a,b"}'), '{"cmxabc":"a,b"}');
    assert.equal(resolveGroupLayersParam("not json"), "not json");
  });

  test("without a table, nothing changes", () => {
    setLegacyLayerIds(undefined);
    assert.equal(resolveLayerId("841"), "841");
    assert.equal(resolveLayersParam("841,abc_l"), "841,abc_l");
    assert.equal(resolveGroupLayersParam('{"abc":"a"}'), '{"abc":"a"}');
  });
});
