/**
 * Trusted kernel. One meaning rule for each constructor.
 *
 * Succeed(v) finishes with success value v. It does not fail.
 * Fail(e) finishes with failure e. It does not succeed.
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

/** Outcome in the same notation as the IR: Succeed(...) or Fail(...). */
export function showOutcome(outcome: Outcome): string {
  switch (outcome.kind) {
    case "success":
      return `Succeed(${showValue(outcome.value)})`;
    case "failure":
      return `Fail(${showValue(outcome.error)})`;
  }
}
