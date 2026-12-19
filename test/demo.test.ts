import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));

function demo(args: string[] = []) {
  return spawnSync(process.execPath, ["src/cli.ts", ...args], {
    cwd: root,
    encoding: "utf8",
  });
}

test("the demo prints a proven receipt and a rejected receipt", () => {
  const result = demo();
  assert.equal(result.status, 0, result.stderr);
  const text = result.stdout;
  assert.match(text, /status: verified/);
  assert.match(text, /status: rejected/);
  assert.match(text, /claim: always-ready succeeds with "ready"/);
  assert.match(text, /By the Succeed rule/);
  assert.match(text, /claim: not-success succeeds/);
  assert.match(text, /By the Fail rule/);
  assert.match(text, /counterexample: outcome Fail\("DbError"\)/);
  assert.match(text, /claim: timeout never fails with tag DbError/);
  assert.match(text, /possible error tags \{Timeout\}/);
  assert.match(text, /claim: db-fail never fails with tag DbError/);
  assert.match(text, /possible error tags \{DbError\}/);
  assert.match(text, /counterexample: error tag DbError from outcome Fail\("DbError"\)/);
  assert.match(text, /assumed:\n {2}- kernel rules for Succeed and Fail \(semantics v0\)/);
  assert.match(text, /wrong:\n {2}- \(none\)/);
});

test("a single toy can be printed as JSON", () => {
  const result = demo([
    "--json",
    "examples/always-ready.program.json",
    "examples/always-ready.claim.json",
  ]);
  assert.equal(result.status, 0, result.stderr);
  const json = JSON.parse(result.stdout) as {
    status: string;
    claims: string[];
    proven: { why: string }[];
    assumed: string[];
    wrong: unknown[];
    semantics: string;
  };
  assert.equal(json.status, "verified");
  assert.deepEqual(json.claims, ["always-ready succeeds with \"ready\""]);
  assert.equal(json.semantics, "v0");
  assert.equal(json.wrong.length, 0);
  assert.match(json.proven[0]?.why ?? "", /Succeed rule/);
  assert.deepEqual(json.assumed, ["kernel rules for Succeed and Fail (semantics v0)"]);
});

test("checking the false toy yourself exits non-zero", () => {
  const result = demo([
    "examples/not-success.program.json",
    "examples/not-success.claim.json",
  ]);
  assert.equal(result.status, 1);
  assert.match(result.stdout, /status: rejected/);
});

test("a verified never-fails-with-tag claim can be printed as JSON", () => {
  const result = demo([
    "--json",
    "examples/timeout.program.json",
    "examples/timeout.claim.json",
  ]);
  assert.equal(result.status, 0, result.stderr);
  const json = JSON.parse(result.stdout) as {
    status: string;
    claims: string[];
    proven: { why: string }[];
    assumed: string[];
    wrong: unknown[];
    semantics: string;
  };
  assert.equal(json.status, "verified");
  assert.deepEqual(json.claims, ["timeout never fails with tag DbError"]);
  assert.equal(json.semantics, "v0");
  assert.equal(json.wrong.length, 0);
  assert.match(json.proven[0]?.why ?? "", /possible error tags \{Timeout\}/);
  assert.deepEqual(json.assumed, ["kernel rules for Succeed and Fail (semantics v0)"]);
});

test("checking a false never-fails-with-tag claim yourself exits non-zero", () => {
  const result = demo([
    "examples/db-fail.program.json",
    "examples/db-fail.claim.json",
  ]);
  assert.equal(result.status, 1);
  assert.match(result.stdout, /status: rejected/);
  assert.match(result.stdout, /counterexample: error tag DbError from outcome Fail\("DbError"\)/);
});

test("a missing file is a rejected receipt, not a crash", () => {
  const result = demo([
    "examples/missing.program.json",
    "examples/always-ready.claim.json",
  ]);
  assert.equal(result.status, 1);
  assert.match(result.stdout, /status: rejected/);
  assert.match(result.stdout, /could not load program examples\/missing\.program\.json/);
  assert.match(result.stdout, /The kernel did not run/);
  assert.match(result.stdout, /assumed:\n {2}- no meaning rule was applied/);
  assert.doesNotMatch(result.stdout, /status: verified/);
});
