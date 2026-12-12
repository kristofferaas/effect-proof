import assert from "node:assert/strict";
import test from "node:test";
import { verify } from "../src/kernel/check.ts";
import { checkProgram, checkSpec, checkTerm, checkValue } from "../src/kernel/syntax.ts";

const ready = {
  name: "always-ready",
  body: { kind: "Succeed", value: { kind: "string", value: "ready" } },
};

const succeeds = {
  program: "examples/always-ready.program.json",
  claims: [
    {
      text: "always-ready succeeds with \"ready\"",
      expect: { kind: "succeeds-with", value: { kind: "string", value: "ready" } },
    },
  ],
};

function texts(errors: { text: string }[]): string[] {
  return errors.map((error) => error.text);
}

test("rejects a program that is not an object", () => {
  const result = checkProgram(null);
  assert.equal(result.ok, false);
  if (!result.ok) assert.deepEqual(texts(result.errors), ["program must be an object"]);
});

test("rejects an empty program name", () => {
  const result = checkProgram({ ...ready, name: "  " });
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.ok(texts(result.errors).includes("program name must be a non-empty string"));
  }
});

test("rejects a missing body", () => {
  const result = checkProgram({ name: "always-ready" });
  assert.equal(result.ok, false);
  if (!result.ok) assert.ok(texts(result.errors).includes("program body is missing"));
});

test("rejects an unknown constructor and names it", () => {
  const result = checkTerm({ kind: "FlatMap", first: ready.body, second: ready.body });
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.deepEqual(texts(result.errors), ["unsupported constructor FlatMap"]);
    assert.match(result.errors[0]?.why ?? "", /no meaning rule for FlatMap/);
  }
});

test("rejects Succeed without a value and Fail without an error", () => {
  const succeed = checkTerm({ kind: "Succeed" });
  const fail = checkTerm({ kind: "Fail" });
  assert.equal(succeed.ok, false);
  assert.equal(fail.ok, false);
  if (!succeed.ok) assert.deepEqual(texts(succeed.errors), ["Succeed needs a value"]);
  if (!fail.ok) assert.deepEqual(texts(fail.errors), ["Fail needs an error"]);
});

test("rejects a non-integer, an unsafe integer, and a boolean written as a number", () => {
  const fraction = checkValue({ kind: "integer", value: 1.5 });
  const unsafe = checkValue({ kind: "integer", value: Number.MAX_SAFE_INTEGER + 1 });
  const flag = checkValue({ kind: "boolean", value: 1 });
  assert.equal(fraction.ok, false);
  assert.equal(unsafe.ok, false);
  assert.equal(flag.ok, false);
  if (!fraction.ok) assert.equal(fraction.errors[0]?.text, "integer value must be a safe integer");
  if (!unsafe.ok) assert.equal(unsafe.errors[0]?.text, "integer value must be a safe integer");
  if (!flag.ok) assert.equal(flag.errors[0]?.text, "boolean value must be true or false");
});

test("rejects an unknown field so a typo cannot change the meaning", () => {
  const result = checkProgram({ ...ready, oops: true });
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.errors[0]?.text, "program: unknown field \"oops\"");
});

test("rejects an empty claim list, a blank sentence, and an unknown expectation", () => {
  const empty = checkSpec({ program: "p.json", claims: [] });
  const blank = checkSpec({
    program: "p.json",
    claims: [{ text: "   ", expect: { kind: "succeeds" } }],
  });
  const unknown = checkSpec({
    program: "p.json",
    claims: [{ text: "anything", expect: { kind: "never-fails" } }],
  });
  assert.equal(empty.ok, false);
  assert.equal(blank.ok, false);
  assert.equal(unknown.ok, false);
  if (!empty.ok) assert.equal(empty.errors[0]?.text, "spec claims must be a non-empty array");
  if (!blank.ok) assert.equal(blank.errors[0]?.text, "claim 1 text must be a non-empty string");
  if (!unknown.ok) {
    assert.equal(unknown.errors[0]?.text, "claim 1 unsupported expectation never-fails");
  }
});

test("rejects succeeds-with without a value and fails-with without an error", () => {
  const succeed = checkSpec({
    program: "p.json",
    claims: [{ text: "it succeeds with ready", expect: { kind: "succeeds-with" } }],
  });
  const fail = checkSpec({
    program: "p.json",
    claims: [{ text: "it fails with DbError", expect: { kind: "fails-with" } }],
  });
  assert.equal(succeed.ok, false);
  assert.equal(fail.ok, false);
  if (!succeed.ok) assert.equal(succeed.errors[0]?.text, "claim 1 succeeds-with needs a value");
  if (!fail.ok) assert.equal(fail.errors[0]?.text, "claim 1 fails-with needs an error");
});

test("a well-formedness failure becomes a rejected receipt and proves nothing", () => {
  const receipt = verify({
    program: { name: "bad", body: { kind: "FlatMap" } },
    spec: succeeds,
    programPath: "examples/always-ready.program.json",
  });
  assert.equal(receipt.status, "rejected");
  assert.deepEqual(receipt.proven, []);
  assert.equal(receipt.wrong[0]?.text, "unsupported constructor FlatMap");
  assert.match(receipt.wrong[0]?.why ?? "", /no meaning rule for FlatMap/);
});

test("a spec that names a different file is not checked against this program", () => {
  const receipt = verify({
    program: ready,
    spec: { ...succeeds, program: "examples/other.program.json" },
    programPath: "examples/always-ready.program.json",
  });
  assert.equal(receipt.status, "rejected");
  assert.deepEqual(receipt.proven, []);
  assert.equal(
    receipt.wrong[0]?.text,
    "spec names examples/other.program.json, not examples/always-ready.program.json",
  );
  assert.match(receipt.wrong[0]?.why ?? "", /does not apply a meaning rule/);
});

test("reports every well-formedness problem, not only the first", () => {
  const result = checkProgram({
    name: "",
    body: { kind: "Succeed", value: { kind: "integer", value: 1.2 } },
    extra: 1,
  });
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.deepEqual(texts(result.errors), [
      "program: unknown field \"extra\"",
      "program name must be a non-empty string",
      "Succeed value: integer value must be a safe integer",
    ]);
  }
});
