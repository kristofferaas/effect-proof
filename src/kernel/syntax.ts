/**
 * Trusted kernel. The input language: plain values, Succeed, Fail, and claims.
 * A program and a spec are separate. Well-formedness accepts only this
 * language. Anything else is an error, not a guess.
 *
 * A string error's tag is that string. "Never fails with tag DbError" names
 * one tag in the error channel.
 */

export type Value =
  | { kind: "boolean"; value: boolean }
  | { kind: "integer"; value: number }
  | { kind: "string"; value: string };

export type Term =
  | { kind: "Succeed"; value: Value }
  | { kind: "Fail"; error: Value };

export type Program = {
  name: string;
  body: Term;
};

export type Expectation =
  | { kind: "succeeds" }
  | { kind: "fails" }
  | { kind: "succeeds-with"; value: Value }
  | { kind: "fails-with"; error: Value }
  | { kind: "never-fails-with-tag"; tag: string };

export type Claim = {
  /** Sentence from the spec file. The receipt prints this unchanged. */
  text: string;
  /** What the kernel checks. It may differ from the sentence. */
  expect: Expectation;
};

export type Spec = {
  /** Program path this spec names, as written in the spec file. */
  program: string;
  claims: Claim[];
};

export type WfError = {
  text: string;
  why: string;
};

export type Wf<T> = { ok: true; value: T } | { ok: false; errors: WfError[] };

function err(text: string, why: string): WfError {
  return { text, why };
}

function ok<T>(value: T): Wf<T> {
  return { ok: true, value };
}

function no(errors: WfError[]): Wf<never> {
  return { ok: false, errors };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function oneLine(value: string): boolean {
  return !value.includes("\n") && !value.includes("\r");
}

function extraFields(
  value: Record<string, unknown>,
  allowed: readonly string[],
  where: string,
): WfError[] {
  const errors: WfError[] = [];
  for (const key of Object.keys(value)) {
    if (!allowed.includes(key)) {
      errors.push(
        err(
          `${where}: unknown field ${JSON.stringify(key)}`,
          `The kernel does not use ${JSON.stringify(key)}. An unknown field is rejected so a typo cannot change the meaning.`,
        ),
      );
    }
  }
  return errors;
}

export function showValue(value: Value): string {
  switch (value.kind) {
    case "boolean":
      return value.value ? "true" : "false";
    case "integer":
      return String(value.value);
    case "string":
      return JSON.stringify(value.value);
  }
}

export function showTerm(term: Term): string {
  switch (term.kind) {
    case "Succeed":
      return `Succeed(${showValue(term.value)})`;
    case "Fail":
      return `Fail(${showValue(term.error)})`;
  }
}

export function sameValue(a: Value, b: Value): boolean {
  switch (a.kind) {
    case "boolean":
      return b.kind === "boolean" && a.value === b.value;
    case "integer":
      return b.kind === "integer" && a.value === b.value;
    case "string":
      return b.kind === "string" && a.value === b.value;
  }
}

/** Slash direction and a leading ./ are not a different path. */
export function samePath(a: string, b: string): boolean {
  const clean = (path: string) => path.replaceAll("\\", "/").replace(/^\.\//, "");
  return clean(a) === clean(b);
}

export function checkValue(input: unknown): Wf<Value> {
  if (!isRecord(input)) {
    return no([
      err(
        "value must be an object",
        "A value is a boolean, an integer, or a string, written as an object with kind and value.",
      ),
    ]);
  }
  if (input.kind === "boolean") {
    const errors = extraFields(input, ["kind", "value"], "boolean");
    if (typeof input.value !== "boolean") {
      errors.push(
        err(
          "boolean value must be true or false",
          "A boolean value is the JSON true or false. Other JSON types are not that value.",
        ),
      );
    }
    if (errors.length > 0 || typeof input.value !== "boolean") return no(errors);
    return ok({ kind: "boolean", value: input.value });
  }
  if (input.kind === "integer") {
    const errors = extraFields(input, ["kind", "value"], "integer");
    if (typeof input.value !== "number" || !Number.isSafeInteger(input.value)) {
      errors.push(
        err(
          "integer value must be a safe integer",
          "An integer is a whole number in JavaScript's safe integer range. Other numbers are not a value this kernel can mean.",
        ),
      );
    }
    if (errors.length > 0 || typeof input.value !== "number" || !Number.isSafeInteger(input.value)) {
      return no(errors);
    }
    return ok({ kind: "integer", value: input.value });
  }
  if (input.kind === "string") {
    const errors = extraFields(input, ["kind", "value"], "string");
    if (typeof input.value !== "string") {
      errors.push(
        err(
          "string value must be a string",
          "A string value is a JSON string. Other JSON types are not that value.",
        ),
      );
    }
    if (errors.length > 0 || typeof input.value !== "string") return no(errors);
    return ok({ kind: "string", value: input.value });
  }
  if (typeof input.kind === "string" && input.kind.length > 0) {
    return no([
      err(
        `unsupported value kind ${input.kind}`,
        `The kernel has no value rule for ${input.kind}. A value kind with no rule is rejected.`,
      ),
    ]);
  }
  return no([
    err(
      "value kind must be boolean, integer, or string",
      "Each value names its kind. Without boolean, integer, or string, the kernel has nothing to mean.",
    ),
  ]);
}

export function checkTerm(input: unknown): Wf<Term> {
  if (!isRecord(input)) {
    return no([
      err(
        "program body must be an object",
        "A body is Succeed or Fail, written as an object. This body is not an object, so it has no constructor to check.",
      ),
    ]);
  }
  if (input.kind === "Succeed") {
    const errors = extraFields(input, ["kind", "value"], "Succeed");
    if (!("value" in input)) {
      errors.push(
        err(
          "Succeed needs a value",
          "Succeed(value) is the whole constructor. Without a value there is no success outcome to prove.",
        ),
      );
      return no(errors);
    }
    const value = checkValue(input.value);
    if (!value.ok) {
      errors.push(
        ...value.errors.map((error) => err(`Succeed value: ${error.text}`, error.why)),
      );
    }
    if (errors.length > 0 || !value.ok) return no(errors);
    return ok({ kind: "Succeed", value: value.value });
  }
  if (input.kind === "Fail") {
    const errors = extraFields(input, ["kind", "error"], "Fail");
    if (!("error" in input)) {
      errors.push(
        err(
          "Fail needs an error",
          "Fail(error) is the whole constructor. Without an error there is no failure outcome to prove.",
        ),
      );
      return no(errors);
    }
    const error = checkValue(input.error);
    if (!error.ok) {
      errors.push(
        ...error.errors.map((item) => err(`Fail error: ${item.text}`, item.why)),
      );
    }
    if (errors.length > 0 || !error.ok) return no(errors);
    return ok({ kind: "Fail", error: error.value });
  }
  if (typeof input.kind === "string" && input.kind.length > 0) {
    return no([
      err(
        `unsupported constructor ${input.kind}`,
        `The kernel has no meaning rule for ${input.kind}. A constructor with no rule is rejected, not given a meaning.`,
      ),
    ]);
  }
  return no([
    err(
      "program body kind must be Succeed or Fail",
      "The body has to name a constructor. This kernel only has meaning rules for Succeed and Fail.",
    ),
  ]);
}

export function checkProgram(input: unknown): Wf<Program> {
  if (!isRecord(input)) {
    return no([
      err(
        "program must be an object",
        "The kernel reads a program as a JSON object with a name and a body. This input is not an object, so there is nothing to check.",
      ),
    ]);
  }
  const errors = extraFields(input, ["name", "body"], "program");
  let name: string | undefined;
  if (typeof input.name !== "string" || input.name.trim().length === 0) {
    errors.push(
      err(
        "program name must be a non-empty string",
        "The program name is how the receipt talks about this program. An empty name does not identify it.",
      ),
    );
  } else if (!oneLine(input.name)) {
    errors.push(
      err(
        "program name must be a single line",
        "The receipt prints the name on one line. A name with a line break would break that line.",
      ),
    );
  } else {
    name = input.name;
  }
  if (!("body" in input)) {
    errors.push(
      err(
        "program body is missing",
        "A program is a name and one body. Without a body there is no constructor to give a meaning.",
      ),
    );
    return no(errors);
  }
  const body = checkTerm(input.body);
  if (!body.ok) errors.push(...body.errors);
  if (errors.length > 0 || name === undefined || !body.ok) return no(errors);
  return ok({ name, body: body.value });
}

function checkExpectation(input: unknown, at: string): Wf<Expectation> {
  if (!isRecord(input)) {
    return no([
      err(
        `${at} expect must be an object`,
        "The kernel checks a structured expectation. It does not parse the claim sentence into one.",
      ),
    ]);
  }
  if (input.kind === "succeeds" || input.kind === "fails") {
    const errors = extraFields(input, ["kind"], at);
    if (errors.length > 0) return no(errors);
    return ok({ kind: input.kind });
  }
  if (input.kind === "succeeds-with") {
    const errors = extraFields(input, ["kind", "value"], at);
    if (!("value" in input)) {
      errors.push(
        err(
          `${at} succeeds-with needs a value`,
          "succeeds-with names the success value. Without it the kernel cannot tell which outcome would count.",
        ),
      );
      return no(errors);
    }
    const value = checkValue(input.value);
    if (!value.ok) {
      errors.push(...value.errors.map((error) => err(`${at} value: ${error.text}`, error.why)));
    }
    if (errors.length > 0 || !value.ok) return no(errors);
    return ok({ kind: "succeeds-with", value: value.value });
  }
  if (input.kind === "fails-with") {
    const errors = extraFields(input, ["kind", "error"], at);
    if (!("error" in input)) {
      errors.push(
        err(
          `${at} fails-with needs an error`,
          "fails-with names the failure. Without it the kernel cannot tell which outcome would count.",
        ),
      );
      return no(errors);
    }
    const error = checkValue(input.error);
    if (!error.ok) {
      errors.push(...error.errors.map((item) => err(`${at} error: ${item.text}`, item.why)));
    }
    if (errors.length > 0 || !error.ok) return no(errors);
    return ok({ kind: "fails-with", error: error.value });
  }
  if (input.kind === "never-fails-with-tag") {
    const errors = extraFields(input, ["kind", "tag"], at);
    if (!("tag" in input)) {
      errors.push(
        err(
          `${at} never-fails-with-tag needs a tag`,
          "never-fails-with-tag names the forbidden error tag. Without it the kernel cannot tell which failure would break the claim.",
        ),
      );
      return no(errors);
    }
    if (typeof input.tag !== "string" || input.tag.trim().length === 0) {
      errors.push(
        err(
          `${at} never-fails-with-tag tag must be a non-empty string`,
          "An error tag is a name such as DbError. An empty tag does not name a failure the walk can look for.",
        ),
      );
    } else if (!oneLine(input.tag)) {
      errors.push(
        err(
          `${at} never-fails-with-tag tag must be a single line`,
          "The receipt prints the tag on one line. A tag with a line break would break that line.",
        ),
      );
    }
    if (errors.length > 0 || typeof input.tag !== "string" || input.tag.trim().length === 0 || !oneLine(input.tag)) {
      return no(errors);
    }
    return ok({ kind: "never-fails-with-tag", tag: input.tag });
  }
  if (typeof input.kind === "string" && input.kind.length > 0) {
    return no([
      err(
        `${at} unsupported expectation ${input.kind}`,
        `The kernel has no check for expectation ${input.kind}. An expectation with no check is rejected.`,
      ),
    ]);
  }
  return no([
    err(
      `${at} expect.kind must be succeeds, fails, succeeds-with, fails-with, or never-fails-with-tag`,
      "The expectation has to name one of those five checks. The claim sentence is not itself the check.",
    ),
  ]);
}

function checkClaim(input: unknown, index: number): Wf<Claim> {
  const at = `claim ${index + 1}`;
  if (!isRecord(input)) {
    return no([
      err(
        `${at} must be an object`,
        "A claim is a sentence plus an expectation. This entry is not an object, so it is not a claim.",
      ),
    ]);
  }
  const errors = extraFields(input, ["text", "expect"], at);
  let text: string | undefined;
  if (typeof input.text !== "string" || input.text.trim().length === 0) {
    errors.push(
      err(
        `${at} text must be a non-empty string`,
        "The receipt quotes the claim sentence. An empty sentence is not a claim a person can review.",
      ),
    );
  } else if (!oneLine(input.text)) {
    errors.push(
      err(
        `${at} text must be a single line`,
        "The receipt prints the claim sentence on one line. A line break in the sentence would break that line.",
      ),
    );
  } else {
    text = input.text;
  }
  const expect = checkExpectation(input.expect, at);
  if (!expect.ok) errors.push(...expect.errors);
  if (errors.length > 0 || text === undefined || !expect.ok) return no(errors);
  return ok({ text, expect: expect.value });
}

export function checkSpec(input: unknown): Wf<Spec> {
  if (!isRecord(input)) {
    return no([
      err(
        "spec must be an object",
        "A spec is a separate file: the program path and a list of claims. This input is not an object.",
      ),
    ]);
  }
  const errors = extraFields(input, ["program", "claims"], "spec");
  let program: string | undefined;
  if (typeof input.program !== "string" || input.program.trim().length === 0) {
    errors.push(
      err(
        "spec program must be a non-empty string",
        "The spec names the program file it is about. Without that path the kernel will not guess which program you meant.",
      ),
    );
  } else if (!oneLine(input.program)) {
    errors.push(
      err(
        "spec program must be a single line",
        "The receipt prints the program path on one line.",
      ),
    );
  } else {
    program = input.program;
  }
  if (!Array.isArray(input.claims) || input.claims.length === 0) {
    errors.push(
      err(
        "spec claims must be a non-empty array",
        "A spec with no claims would have nothing to prove. The kernel does not treat that as verified.",
      ),
    );
    return no(errors);
  }
  const claims: Claim[] = [];
  for (let i = 0; i < input.claims.length; i++) {
    const claim = checkClaim(input.claims[i], i);
    if (claim.ok) claims.push(claim.value);
    else errors.push(...claim.errors);
  }
  if (errors.length > 0 || program === undefined) return no(errors);
  return ok({ program, claims });
}
