import assert from "node:assert/strict";
import test from "node:test";
import { verify } from "../src/kernel/check.ts";
import { errorTag, errorTags, fail, meaning, succeed } from "../src/kernel/semantics.ts";
import type { Program, Spec } from "../src/kernel/syntax.ts";

const readyValue = { kind: "string", value: "ready" } as const;
const dbError = { kind: "string", value: "DbError" } as const;

const succeedProgram: Program = {
  name: "always-ready",
  body: { kind: "Succeed", value: readyValue },
};

const failProgram: Program = {
  name: "not-success",
  body: { kind: "Fail", error: dbError },
};

function spec(program: string, text: string, expect: Spec["claims"][number]["expect"]): Spec {
  return { program, claims: [{ text, expect }] };
}

function check(program: Program, programPath: string, claim: Spec) {
  return verify({ program, spec: claim, programPath });
}

test("Succeed means success with that value, and does not fail", () => {
  assert.deepEqual(meaning(succeedProgram.body), succeed(readyValue));
  assert.deepEqual(succeed(readyValue), { kind: "success", value: readyValue });
  const receipt = check(
    succeedProgram,
    "p.json",
    spec("p.json", "it succeeds", { kind: "succeeds" }),
  );
  assert.equal(receipt.status, "verified");
  const asFailure = check(
    succeedProgram,
    "p.json",
    spec("p.json", "it fails", { kind: "fails" }),
  );
  assert.equal(asFailure.status, "rejected");
  assert.equal(asFailure.wrong[0]?.counterexample, "outcome Succeed(\"ready\")");
});

test("Fail means failure with that error, and does not succeed", () => {
  assert.deepEqual(meaning(failProgram.body), fail(dbError));
  assert.deepEqual(fail(dbError), { kind: "failure", error: dbError });
  const receipt = check(
    failProgram,
    "p.json",
    spec("p.json", "it fails with DbError", {
      kind: "fails-with",
      error: dbError,
    }),
  );
  assert.equal(receipt.status, "verified");
  assert.match(receipt.proven[0]?.why ?? "", /By the Fail rule/);
  const asSuccess = check(
    failProgram,
    "p.json",
    spec("p.json", "it succeeds", { kind: "succeeds" }),
  );
  assert.equal(asSuccess.status, "rejected");
  assert.match(asSuccess.wrong[0]?.why ?? "", /does not succeed/);
  assert.equal(asSuccess.wrong[0]?.counterexample, "outcome Fail(\"DbError\")");
});

test("succeeds-with holds only for the named value", () => {
  const holds = check(
    succeedProgram,
    "p.json",
    spec("p.json", "value is ready", { kind: "succeeds-with", value: readyValue }),
  );
  const misses = check(
    succeedProgram,
    "p.json",
    spec("p.json", "value is other", {
      kind: "succeeds-with",
      value: { kind: "string", value: "other" },
    }),
  );
  const failed = check(
    failProgram,
    "p.json",
    spec("p.json", "value is ready", { kind: "succeeds-with", value: readyValue }),
  );
  assert.equal(holds.status, "verified");
  assert.match(holds.proven[0]?.why ?? "", /the value the claim names \("ready"\)/);
  assert.equal(misses.status, "rejected");
  assert.match(misses.wrong[0]?.why ?? "", /not the value the claim names \("other"\)/);
  assert.equal(failed.status, "rejected");
  assert.match(failed.wrong[0]?.why ?? "", /no success value/);
});

test("fails-with holds only for the named error", () => {
  const misses = check(
    failProgram,
    "p.json",
    spec("p.json", "the error is Other", {
      kind: "fails-with",
      error: { kind: "string", value: "Other" },
    }),
  );
  const succeeded = check(
    succeedProgram,
    "p.json",
    spec("p.json", "the error is DbError", { kind: "fails-with", error: dbError }),
  );
  assert.equal(misses.status, "rejected");
  assert.match(misses.wrong[0]?.why ?? "", /not the error the claim names \("Other"\)/);
  assert.equal(succeeded.status, "rejected");
  assert.match(succeeded.wrong[0]?.why ?? "", /no failure to match/);
});

test("a false claim is not listed as proven, and a true sibling still is", () => {
  const receipt = verify({
    program: failProgram,
    programPath: "p.json",
    spec: {
      program: "p.json",
      claims: [
        { text: "it fails", expect: { kind: "fails" } },
        { text: "it succeeds", expect: { kind: "succeeds" } },
      ],
    },
  });
  assert.equal(receipt.status, "rejected");
  assert.deepEqual(
    receipt.proven.map((item) => item.text),
    ["it fails"],
  );
  assert.deepEqual(
    receipt.wrong.map((item) => item.text),
    ["it succeeds"],
  );
});

test("the receipt quotes the claim sentence unchanged", () => {
  const sentence = "this program never fails with tag DbError";
  const receipt = check(
    succeedProgram,
    "p.json",
    spec("p.json", sentence, { kind: "succeeds" }),
  );
  assert.deepEqual(receipt.claims, [sentence]);
  assert.equal(receipt.proven[0]?.text, sentence);
});

test("Succeed walks to an empty error-tag set", () => {
  assert.deepEqual(errorTags(succeedProgram.body), []);
  const receipt = check(
    succeedProgram,
    "p.json",
    spec("p.json", "always-ready never fails with tag DbError", {
      kind: "never-fails-with-tag",
      tag: "DbError",
    }),
  );
  assert.equal(receipt.status, "verified");
  assert.match(receipt.proven[0]?.why ?? "", /possible error tags \{\}/);
  assert.match(receipt.proven[0]?.why ?? "", /never fails with tag DbError/);
});

test("Fail walks to the tag of a string error", () => {
  assert.equal(errorTag(dbError), "DbError");
  assert.deepEqual(errorTags(failProgram.body), ["DbError"]);
  const other: Program = {
    name: "timeout",
    body: { kind: "Fail", error: { kind: "string", value: "Timeout" } },
  };
  assert.deepEqual(errorTags(other.body), ["Timeout"]);
  const holds = check(
    other,
    "p.json",
    spec("p.json", "timeout never fails with tag DbError", {
      kind: "never-fails-with-tag",
      tag: "DbError",
    }),
  );
  assert.equal(holds.status, "verified");
  assert.match(holds.proven[0]?.why ?? "", /possible error tags \{Timeout\}/);
  const broken = check(
    failProgram,
    "p.json",
    spec("p.json", "not-success never fails with tag DbError", {
      kind: "never-fails-with-tag",
      tag: "DbError",
    }),
  );
  assert.equal(broken.status, "rejected");
  assert.match(broken.wrong[0]?.why ?? "", /can fail with tag DbError/);
  assert.equal(
    broken.wrong[0]?.counterexample,
    "error tag DbError from outcome Fail(\"DbError\")",
  );
});

test("a non-string failure has no tag, so a named tag is still absent", () => {
  const flag: Program = {
    name: "flag",
    body: { kind: "Fail", error: { kind: "boolean", value: false } },
  };
  assert.equal(errorTag({ kind: "boolean", value: false }), undefined);
  assert.deepEqual(errorTags(flag.body), []);
  const receipt = check(
    flag,
    "p.json",
    spec("p.json", "flag never fails with tag DbError", {
      kind: "never-fails-with-tag",
      tag: "DbError",
    }),
  );
  assert.equal(receipt.status, "verified");
  assert.match(receipt.proven[0]?.why ?? "", /possible error tags \{\}/);
});

test("meaning rules explain boolean and integer outcomes too", () => {
  const program: Program = {
    name: "count",
    body: { kind: "Succeed", value: { kind: "integer", value: 2 } },
  };
  const receipt = check(
    program,
    "p.json",
    spec("p.json", "count succeeds with 2", {
      kind: "succeeds-with",
      value: { kind: "integer", value: 2 },
    }),
  );
  assert.equal(receipt.status, "verified");
  assert.match(receipt.proven[0]?.why ?? "", /Succeed\(2\)/);
  const flag: Program = {
    name: "flag",
    body: { kind: "Fail", error: { kind: "boolean", value: false } },
  };
  const failed = check(
    flag,
    "p.json",
    spec("p.json", "flag fails with false", {
      kind: "fails-with",
      error: { kind: "boolean", value: false },
    }),
  );
  assert.equal(failed.status, "verified");
  assert.match(failed.proven[0]?.why ?? "", /Fail\(false\)/);
});
