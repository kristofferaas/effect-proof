import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { verify } from "../src/kernel/check.ts";
import { printReceipt, receiptData } from "../src/kernel/receipt.ts";
import { KERNEL_ASSUMPTION } from "../src/kernel/semantics.ts";

const root = fileURLToPath(new URL("..", import.meta.url));

function load(file: string): unknown {
  return JSON.parse(fs.readFileSync(path.join(root, file), "utf8")) as unknown;
}

function run(programPath: string, specPath: string) {
  return verify({
    program: load(programPath),
    spec: load(specPath),
    programPath,
  });
}

test("the always-ready toy is proven", () => {
  const receipt = run(
    "examples/always-ready.program.json",
    "examples/always-ready.claim.json",
  );
  assert.equal(receipt.status, "verified");
  assert.deepEqual(receipt.claims, ["always-ready succeeds with \"ready\""]);
  assert.deepEqual(receipt.assumed, [KERNEL_ASSUMPTION]);
  assert.deepEqual(receipt.wrong, []);
  assert.equal(receipt.proven.length, 1);
  assert.match(receipt.proven[0]?.why ?? "", /By the Succeed rule/);
  assert.match(receipt.proven[0]?.why ?? "", /Succeed\("ready"\)/);
  assert.equal(
    printReceipt(receipt),
    [
      "status: verified",
      "program: examples/always-ready.program.json",
      "claim: always-ready succeeds with \"ready\"",
      "proven:",
      "  - always-ready succeeds with \"ready\"",
      `    why: ${receipt.proven[0]?.why}`,
      "assumed:",
      "  - kernel rules for Succeed and Fail (semantics v0)",
      "wrong:",
      "  - (none)",
      "",
    ].join("\n"),
  );
  assert.equal(receiptData(receipt).status, "verified");
});

test("the timeout toy never fails with tag DbError", () => {
  const receipt = run("examples/timeout.program.json", "examples/timeout.claim.json");
  assert.equal(receipt.status, "verified");
  assert.deepEqual(receipt.claims, ["timeout never fails with tag DbError"]);
  assert.deepEqual(receipt.assumed, [KERNEL_ASSUMPTION]);
  assert.deepEqual(receipt.wrong, []);
  assert.equal(receipt.proven.length, 1);
  assert.match(receipt.proven[0]?.why ?? "", /Walking timeout's body Fail\("Timeout"\)/);
  assert.match(receipt.proven[0]?.why ?? "", /possible error tags \{Timeout\}/);
  assert.equal(
    printReceipt(receipt),
    [
      "status: verified",
      "program: examples/timeout.program.json",
      "claim: timeout never fails with tag DbError",
      "proven:",
      "  - timeout never fails with tag DbError",
      `    why: ${receipt.proven[0]?.why}`,
      "assumed:",
      "  - kernel rules for Succeed and Fail (semantics v0)",
      "wrong:",
      "  - (none)",
      "",
    ].join("\n"),
  );
});

test("the db-fail toy is rejected with the DbError tag as the counterexample", () => {
  const receipt = run("examples/db-fail.program.json", "examples/db-fail.claim.json");
  assert.equal(receipt.status, "rejected");
  assert.deepEqual(receipt.proven, []);
  assert.deepEqual(receipt.claims, ["db-fail never fails with tag DbError"]);
  assert.equal(receipt.wrong[0]?.text, "db-fail never fails with tag DbError");
  assert.equal(
    receipt.wrong[0]?.counterexample,
    "error tag DbError from outcome Fail(\"DbError\")",
  );
  assert.match(receipt.wrong[0]?.why ?? "", /Walking db-fail's body Fail\("DbError"\)/);
  assert.match(receipt.wrong[0]?.why ?? "", /possible error tags \{DbError\}/);
  assert.match(receipt.wrong[0]?.why ?? "", /can fail with tag DbError/);
  const text = printReceipt(receipt);
  assert.match(text, /status: rejected/);
  assert.match(text, /proven:\n {2}- \(none\)/);
  assert.match(text, /assumed:\n {2}- kernel rules for Succeed and Fail \(semantics v0\)/);
  assert.match(text, /counterexample: error tag DbError from outcome Fail\("DbError"\)/);
});

test("the not-success toy is rejected and shows why", () => {
  const receipt = run(
    "examples/not-success.program.json",
    "examples/not-success.claim.json",
  );
  assert.equal(receipt.status, "rejected");
  assert.deepEqual(receipt.proven, []);
  assert.deepEqual(receipt.claims, ["not-success succeeds"]);
  assert.equal(receipt.wrong[0]?.text, "not-success succeeds");
  assert.equal(receipt.wrong[0]?.counterexample, "outcome Fail(\"DbError\")");
  assert.match(receipt.wrong[0]?.why ?? "", /By the Fail rule/);
  assert.match(receipt.wrong[0]?.why ?? "", /does not succeed/);
  const text = printReceipt(receipt);
  assert.match(text, /status: rejected/);
  assert.match(text, /proven:\n {2}- \(none\)/);
  assert.match(text, /assumed:\n {2}- kernel rules for Succeed and Fail \(semantics v0\)/);
  assert.match(text, /counterexample: outcome Fail\("DbError"\)/);
});
