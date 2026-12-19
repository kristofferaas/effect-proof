# Weekly log

Short notes on what changed in public. The verifier follows [the roadmap](../ROADMAP.md).

## Week 0 (2026-12-10): survey, decision note, roadmap

Research and setup only. No verifier yet.

We read Anneal's README, principles, threat model, trust writeup, and architecture note, and wrote down what the kernel is asked to trust and what a receipt contains. The survey of Lean 4, Dafny, F\*, Rocq, Why3, Z3, cvc5, TypeScript verifiers, and Effect's `E`, `R`, and Schema is in [prior art](prior-art.md). The choice is a small Effect IR checked by a small TypeScript kernel, in [decision 0001](decisions/0001-approach.md). SMT solvers may propose certificates later. They are not the checker.

## Week 1 (2026-12-12): Succeed, Fail, and a receipt

This is run 1 of 4 before the first PMF check.

The verifier runs. A program is a JSON file whose body is only `Succeed` or `Fail`. A specification is a separate claim file: the sentence you wrote, plus the structured expectation the kernel checks. `npm run demo` checks one claim that holds and one that does not, and prints a receipt for each.

A receipt is the report of that check. It always has three sections. Proven is a claim the kernel accepted, with the meaning rule that justifies it. Assumed is what this run trusts without proof: the kernel rules for `Succeed` and `Fail` (semantics v0). Wrong is a claim that is false, with the outcome that shows why, or an input the kernel refuses because it is not well formed.

The kernel is `src/kernel`. It is well-formedness, one meaning rule per constructor, and a printer that does not decide anything. The examples, the tests, and the command-line loader are outside it. The kernel does not check that the claim sentence is what you meant. It checks the expectation, and it prints the sentence so you can review it.

## Week 2 (2026-12-19): never fails with tag DbError

This is weekly run 2 of 4 before the first PMF check.

Step 2 adds one claim: this program never fails with tag `DbError`. The program is still only `Succeed` or `Fail`. The kernel walks those two constructors and collects the possible error tags. `Succeed` contributes none. `Fail` with a string error contributes that string as the tag. In this IR, a string error's tag is the string itself. A boolean or an integer failure has no tag.

That walk is a proof about the model, separate from the outcome of one run. Effect's error channel `E` is a type: the set of tags a program can fail with. `timeout` fails with `Timeout`, so the claim that it never fails with `DbError` is proven. `db-fail` fails with `DbError`, so the same claim is rejected, and the receipt names that tag as the counterexample.

`npm run demo` still exits 0. It now prints the Step 1 receipts and these two Step 2 receipts. Checking your own files still exits 1 when the receipt is not `verified`.
