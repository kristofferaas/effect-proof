import assert from "node:assert/strict";
import test from "node:test";
import { phase, phaseLabel } from "../src/index.ts";

test("the repository phase is pre-alpha", () => {
  assert.equal(phase, "pre-alpha");
  assert.equal(phaseLabel(), "pre-alpha");
});
