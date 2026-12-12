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
