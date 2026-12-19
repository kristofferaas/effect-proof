/**
 * Trusted kernel. One meaning rule for each constructor.
 *
 * Succeed(v) finishes with success value v. It does not fail.
 * Fail(e) finishes with failure e. It does not succeed.
 *
 * The error channel E is the set of tags a program can fail with. Walking
 * the two constructors computes that set: Succeed contributes none, and
 * Fail contributes the tag of its error when the error is a string.
 *
 * These rules are trusted: nothing else checks them. The receipt lists them
 * under assumed.
 */

import { showValue, type Term, type Value } from "./syntax.ts";

export const SEMANTICS_VERSION = "v0";

export const KERNEL_ASSUMPTION =
  `kernel rules for Succeed and Fail (semantics ${SEMANTICS_VERSION})`;

export type Outcome =
  | { kind: "success"; value: Value }
  | { kind: "failure"; error: Value };

/** Succeed(v) means success value v. */
export function succeed(value: Value): Outcome {
  return { kind: "success", value };
}

/** Fail(e) means failure e. */
export function fail(error: Value): Outcome {
  return { kind: "failure", error };
}

/** Apply the one rule for this constructor. */
export function meaning(term: Term): Outcome {
  switch (term.kind) {
    case "Succeed":
      return succeed(term.value);
    case "Fail":
      return fail(term.error);
  }
}

/**
 * The tag of an error value. A string error's tag is that string.
 * A boolean or an integer has no tag in this IR.
 */
export function errorTag(error: Value): string | undefined {
  return error.kind === "string" ? error.value : undefined;
}

/**
 * Walk the term and collect every error tag it can produce.
 * Succeed has the empty set. Fail has the tag of its error, or the empty
 * set when that error has no tag.
 */
export function errorTags(term: Term): string[] {
  switch (term.kind) {
    case "Succeed":
      return [];
    case "Fail": {
      const tag = errorTag(term.error);
      return tag === undefined ? [] : [tag];
    }
  }
}

/** The walked set, in the notation of a type: {} or {DbError}. */
export function showTags(tags: readonly string[]): string {
  return `{${tags.join(", ")}}`;
}

/** Outcome in the same notation as the IR: Succeed(...) or Fail(...). */
export function showOutcome(outcome: Outcome): string {
  switch (outcome.kind) {
    case "success":
      return `Succeed(${showValue(outcome.value)})`;
    case "failure":
      return `Fail(${showValue(outcome.error)})`;
  }
}
