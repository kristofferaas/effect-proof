import assert from "node:assert/strict";
import test from "node:test";
import { printReceipt, receiptData, type Receipt } from "../src/kernel/receipt.ts";
import { KERNEL_ASSUMPTION, SEMANTICS_VERSION } from "../src/kernel/semantics.ts";

function receipt(overrides: Partial<Receipt> = {}): Receipt {
  return {
    status: "verified",
    program: "examples/always-ready.program.json",
    claims: ["always-ready succeeds with \"ready\""],
    proven: [
      {
        text: "always-ready succeeds with \"ready\"",
        why: "By the Succeed rule, always-ready's body Succeed(\"ready\") means outcome Succeed(\"ready\"), which is the value the claim names (\"ready\").",
      },
    ],
    assumed: [KERNEL_ASSUMPTION],
    wrong: [],
    semantics: SEMANTICS_VERSION,
    ...overrides,
  };
}

test("formats a proven receipt with an empty wrong section", () => {
  const text = printReceipt(receipt());
  assert.equal(
    text,
    [
      "status: verified",
      "program: examples/always-ready.program.json",
      "claim: always-ready succeeds with \"ready\"",
      "proven:",
      "  - always-ready succeeds with \"ready\"",
      "    why: By the Succeed rule, always-ready's body Succeed(\"ready\") means outcome Succeed(\"ready\"), which is the value the claim names (\"ready\").",
      "assumed:",
      "  - kernel rules for Succeed and Fail (semantics v0)",
      "wrong:",
      "  - (none)",
      "",
    ].join("\n"),
  );
});

test("formats a wrong receipt with the counterexample and an empty proven section", () => {
  const text = printReceipt(
    receipt({
      status: "rejected",
      program: "examples/not-success.program.json",
      claims: ["not-success succeeds"],
      proven: [],
      wrong: [
        {
          text: "not-success succeeds",
          why: "By the Fail rule, not-success's body Fail(\"DbError\") means outcome Fail(\"DbError\"), so the program does not succeed.",
          counterexample: "outcome Fail(\"DbError\")",
        },
      ],
    }),
  );
  assert.equal(
    text,
    [
      "status: rejected",
      "program: examples/not-success.program.json",
      "claim: not-success succeeds",
      "proven:",
      "  - (none)",
      "assumed:",
      "  - kernel rules for Succeed and Fail (semantics v0)",
      "wrong:",
      "  - not-success succeeds",
      "    why: By the Fail rule, not-success's body Fail(\"DbError\") means outcome Fail(\"DbError\"), so the program does not succeed.",
      "    counterexample: outcome Fail(\"DbError\")",
      "",
    ].join("\n"),
  );
});

test("formats assumed entries, including a tainted receipt the printer does not rewrite", () => {
  const text = printReceipt(
    receipt({
      status: "tainted",
      claims: [],
      proven: [],
      assumed: [
        KERNEL_ASSUMPTION,
        "the clock returns a positive integer",
      ],
      wrong: [],
    }),
  );
  assert.match(text, /^status: tainted\n/);
  assert.match(text, /claim: \(none\)\n/);
  assert.match(text, /assumed:\n {2}- kernel rules for Succeed and Fail \(semantics v0\)\n {2}- the clock returns a positive integer\n/);
  assert.match(text, /proven:\n {2}- \(none\)\n/);
  assert.match(text, /wrong:\n {2}- \(none\)\n$/);
});

test("formats a rejected never-fails-with-tag receipt with the walked tag", () => {
  const text = printReceipt(
    receipt({
      status: "rejected",
      program: "examples/db-fail.program.json",
      claims: ["db-fail never fails with tag DbError"],
      proven: [],
      wrong: [
        {
          text: "db-fail never fails with tag DbError",
          why: "Walking db-fail's body Fail(\"DbError\") by the Fail rule finds possible error tags {DbError}. The program can fail with tag DbError.",
          counterexample: "error tag DbError from outcome Fail(\"DbError\")",
        },
      ],
    }),
  );
  assert.equal(
    text,
    [
      "status: rejected",
      "program: examples/db-fail.program.json",
      "claim: db-fail never fails with tag DbError",
      "proven:",
      "  - (none)",
      "assumed:",
      "  - kernel rules for Succeed and Fail (semantics v0)",
      "wrong:",
      "  - db-fail never fails with tag DbError",
      "    why: Walking db-fail's body Fail(\"DbError\") by the Fail rule finds possible error tags {DbError}. The program can fail with tag DbError.",
      "    counterexample: error tag DbError from outcome Fail(\"DbError\")",
      "",
    ].join("\n"),
  );
});

test("JSON carries the same fields as the text, and no extra verdict", () => {
  const data = receiptData(receipt());
  assert.deepEqual(Object.keys(data), [
    "status",
    "program",
    "claims",
    "proven",
    "assumed",
    "wrong",
    "semantics",
  ]);
  assert.equal(data.status, "verified");
  assert.equal(data.semantics, "v0");
  assert.equal(data.proven[0]?.why.includes("Succeed rule"), true);
  assert.deepEqual(data.assumed, ["kernel rules for Succeed and Fail (semantics v0)"]);
  assert.deepEqual(data.wrong, []);
});
