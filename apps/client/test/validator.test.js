import { describe, test } from "node:test";
import assert from "node:assert/strict";

import { isValidLayerId } from "../src/utils/Validator.js";

describe("isValidLayerId", () => {
  test("accepts the ids of API v1/v2", () => {
    assert.equal(isValidLayerId("2"), true);
    assert.equal(isValidLayerId("vzjhpz"), true);
    assert.equal(isValidLayerId("d41d8cd98f00b204e9800998ecf8427e"), true);
  });

  test("accepts the cuids of API v3, also with a placement suffix", () => {
    assert.equal(isValidLayerId("cmxhafh8a0010jwj9wis0c1bp"), true);
    assert.equal(
      isValidLayerId(
        "cmxhafh8a0010jwj9wis0c1bp~b1e5f9b0-0f1a-4b1c-9c2e-3a7d5e6f8a01"
      ),
      true
    );
  });

  test("rejects the client's own and other layers", () => {
    assert.equal(isValidLayerId("osm-vector"), false);
    assert.equal(isValidLayerId("cmxhafh8a0010"), false);
    assert.equal(isValidLayerId(undefined), false);
  });
});
