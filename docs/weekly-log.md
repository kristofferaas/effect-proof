# Weekly log

Short notes on what changed in public. The verifier follows [the roadmap](../ROADMAP.md).

## Week 0 (2026-12-10): survey, decision note, roadmap

Research and setup only. No verifier yet.

We read Anneal's README, principles, threat model, trust writeup, and architecture note, and wrote down what the kernel is asked to trust and what a receipt contains. The survey of Lean 4, Dafny, F\*, Rocq, Why3, Z3, cvc5, TypeScript verifiers, and Effect's `E`, `R`, and Schema is in [prior art](prior-art.md). The choice is a small Effect IR checked by a small TypeScript kernel, in [decision 0001](decisions/0001-approach.md). SMT solvers may propose certificates later. They are not the checker.
