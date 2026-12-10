# 0001. A small Effect IR, checked by a small TypeScript kernel

- Status: accepted
- Date: 2026-12-10

Words for the ideas in this note are defined in [prior art](../prior-art.md): specification, proof, kernel, trusted computing base, soundness, verification condition, SMT solver, receipt.

## Context

We want an [Anneal](https://github.com/google/anneal)-style verifier for [Effect](https://effect.website) programs. Anneal's [README](https://github.com/google/anneal/blob/main/README.md) fixes the shape: program, specification, and proof, checked by a small kernel, reported as a receipt of what was proved, what was assumed, and what is wrong. Anneal's [promise](https://github.com/google/anneal/blob/main/PRINCIPLES.md) is conditional. The audit log has to be right, and the tool has to report errors instead of guessing.

The author of this repo is strong in TypeScript and Effect, and new to formal verification. The verifier has to be learnable in this repo, one running example at a time. Lean 4 is how Anneal checks proofs. It is not a requirement for us. Copying Anneal's Rust-to-Lean pipeline would mean learning Lean, writing an Effect semantics in Lean, and trusting a large capture tool before any toy program prints a receipt.

Effect already tracks expected errors (`E`) and required services (`R`) in types, and Schema describes decode and encode. [Prior art](../prior-art.md) records the limit of those guarantees. They do not prove that an error tag is unreachable, that a defect cannot happen, that a success value meets a predicate, or that `decode(encode(x))` equals `x`. TypeScript's own [design goals](https://github.com/microsoft/TypeScript/wiki/TypeScript-Design-Goals) say a sound type system is a non-goal.

Two facts from the survey drive the choice:

1. Tools that trust an SMT solver's `unsat` answer (Dafny's usual path, F\*, tslaw) have a large TCB. A bug in the translator prints a proof that is not one.
2. Tools that split search from checking (Lean, Rocq, Anneal, and the much smaller [formver-ts](https://github.com/n3m6/formver-ts)) can keep the trusted part readable. formver-ts is the closest working sketch: Z3 proposes a certificate, a kernel checks a term, and the pure TypeScript subset is not Effect.

## Options

### A. Lean 4 as the kernel, in the style of Anneal

Translate an Effect program into Lean and check proofs with Lean's kernel.

This is the strongest long-term logic. It is the wrong first system. The author would be learning Lean before learning what a specification is, on programs they already know. The Effect semantics in Lean would themselves be a large trusted text. We can emit Lean later if the certificate language outgrows what we will read. We do not start there.

### B. Dafny, F\*, or Why3 as the checker

Translate Effect into one of those languages and accept their result.

You get automation and a real spec language quickly. The trusted base is the translator plus their stack (for Dafny: Dafny, Boogie, and Z3). Effect code is not a Dafny method or an F\* computation until we say how `E`, `R`, defects, and interruption are encoded. That encoding is the actual work, and these tools would hide it inside a large translator. LemmaScript's design notes already treat that gap as the place bugs hide, and they do not cover `await`.

### C. Trust Z3 or cvc5 directly on formulas we generate

Write verification conditions and treat `unsat` as success.

Fast, and counterexamples are good for learning. The solver becomes the kernel. Z3 is a large C++ prover. cvc5 can print proofs (CPC, Alethe, LFSC), but checking those formats is another project. tslaw's README says this arrangement plainly: the translation and the solver are trusted, and the tool has had soundness bugs.

### D. A small Effect IR, a small TypeScript kernel, SMT only as an untrusted helper

Write programs in a tiny intermediate representation that has Effect's shape. State specs beside that IR. Check claims in a kernel written in ordinary TypeScript. When a claim needs search, an SMT solver may propose a certificate or a counterexample. The kernel checks the certificate. A bare `unsat` is not a proof.

This is the option below.

## Decision

We take option D.

### Input

The kernel reads a **restricted IR**, not arbitrary TypeScript and not the Effect runtime.

Early programs are written directly in the IR, as data. The first constructors are enough for toys:

- `Succeed(value)` and `Fail(error)`
- `FlatMap` (the sequencing `Effect.gen` uses when you `yield*`)
- plain values: booleans, integers, strings, and tagged records
- later, a schema-shaped `Decode` / `Encode` pair with an explicit failure

Constructors the kernel has no rule for are rejected. The run fails closed. We do not invent a meaning for `any`, classes, prototypes, fibers, or the real `effect` package until a step on the roadmap adds a rule.

A front end that reads real `.ts` files is **untrusted**. When it appears, it will lower a subset (`Effect.succeed`, `Effect.fail`, `Effect.gen`, and a slice of Schema) into this IR. The receipt names the IR as what was proved. It may name the source file as the input to the front end. It must not say the TypeScript was verified until we have a separate argument that the lowering matches the program. Until then, a human can review the IR, which is why the IR has to stay small and readable.

### Where specs live

Specs are a separate file of claims about an IR program. They are not comments scraped out of arbitrary TypeScript, and they are not the Effect type.

A claim is a sentence in a fixed grammar, for example:

- "for every input in this set, the program's outcome is not `Fail` with tag `DbError`"
- "for every value in this set, `decode(encode(v))` equals `v`"

The kernel checks that the program meets the claim. It does not check that the claim is what the author meant. The receipt prints the claim in the words the spec file used, so a person can review that sentence. That is Anneal's split between "satisfies the stated spec" and "does what the maintainer hoped," from the [threat model](https://github.com/google/anneal/blob/main/THREAT_MODEL.md).

Effect's `E` and `R` are inputs to the front end, not specs. A typed error channel can suggest a claim ("`DbError` is not in the outcome"). The kernel still has to prove that claim from the IR rules.

### Who produces proofs

Three producers, only one of them trusted:

1. **The kernel, on tiny programs.** For the first steps, the kernel walks the IR with its own rules and builds the outcome itself. Finite inputs can be enumerated. This is still a proof in the small sense: the walk is an application of rules the kernel contains. There is no separate proof object to forge, because the kernel is the checker.
2. **An untrusted SMT solver, later.** Z3 or cvc5 may search. The accepted evidence is a certificate the kernel checks. The first certificate shape is a **Farkas certificate** for quantifier-free linear integer arithmetic: numbers such that a weighted sum of the inequalities is a contradiction. formver-ts uses this idea. We check the arithmetic ourselves. If the claim is outside that fragment, the solver's `unsat` is reported as "not checked." cvc5's Alethe or LFSC output is a later option, not the first checker.
3. **A person, or a tactic, writing certificate steps.** A tactic is an untrusted program that prints certificate steps. Manual steps are data, not TypeScript that the kernel evals. The kernel accepts a step only when it matches a rule.

No `sorry`. An admitted gap is written as an assumption, and the receipt is tainted (see below). We do not have a hole that still counts as verified.

### The trusted kernel, and how small it stays

The kernel is four pieces, all in this repository, all in TypeScript:

1. **Well-formedness.** The IR and the spec parse, and every name they use is in scope.
2. **Semantics.** One rule for each IR constructor: what outcome it produces (success value, typed failure, or a defect we model explicitly).
3. **Certificate checker.** For claims the walk does not settle, check a certificate against those rules. Includes the Farkas arithmetic check when we add it.
4. **Receipt printer.** Render the result. No logic in the printer.

Outside the kernel, and not trusted: the SMT solver, tactics, the TypeScript parser, the Effect runtime, tests, and the future `.ts` front end.

Size target: a newcomer can read the kernel in an afternoon. In practice that means a few hundred lines once the first claims exist, with one module of semantic rules and one module for certificates. We do not grow the kernel to swallow a solver, a general proof assistant, or Effect's fiber runtime. A new Effect feature becomes a kernel rule only when that rule is short and has a test that would fail if the rule were wrong. Otherwise the feature is rejected, or it is an assumption printed on the receipt.

The kernel is trusted code. It will have bugs. Soundness means we try to make those bugs local and visible: each rule has a test that a bad rule would accept a program that fails the spec. That is not a proof of the kernel. It is the discipline that keeps it small enough to audit. Anneal's promise has the same shape. The receipt is conditional on this kernel and on the assumptions it lists.

### Receipt format

Every run prints plain text and the same content as JSON. The text is the thing a person reads. Three sections, always present:

```text
status: verified
program: examples/never-db.json
claim: for every id in {1, 2}, lookup(id) does not fail with DbError
proven:
  - for every id in {1, 2}, lookup(id) does not fail with DbError
assumed:
  - kernel rules for Succeed, Fail, and FlatMap (semantics v0)
wrong:
  - (none)
```

A false claim:

```text
status: rejected
program: examples/div.json
claim: for every integer n, divide(n, 0) does not fail
proven:
  - (none)
assumed:
  - kernel rules for Succeed and Fail (semantics v0)
wrong:
  - counterexample: n = 1, outcome Fail(DivByZero)
```

`status` is one of:

- `verified`. The kernel checked every claim. Assumptions are still listed. They are the TCB for this run (which rules, which version).
- `tainted`. The kernel checked the claims only by using an admitted gap (an uninterpreted helper, a service treated as "obeys its spec" without a proof, a front end we did not review). The gap is under `assumed`. Exit status is success only when the user passed an explicit "allow tainted" flag. The default is failure, so a green CI run is not a tainted one.
- `rejected`. A claim is false, and `wrong` holds a counterexample when we have one. Or the input used syntax with no rule. That is also `rejected`, with the constructor named under `wrong`. We do not print `verified` for a fragment and drop the rest.

JSON uses the same fields: `status`, `program`, `claims`, `proven`, `assumed`, `wrong`, `semantics` (a version string). No extra verdict channel. If we later need a hash of the inputs, it is added as a field the printer does not interpret.

## Consequences

- The first runnable program is an IR file, not a `.ts` file that imports `effect`. The roadmap says when real Effect syntax starts.
- We can learn the vocabulary (spec, invariant, soundness, TCB) on programs that fit on a page.
- Arithmetic proofs wait until the certificate checker exists. Before that, integer claims are either enumerated over a finite set written in the spec, or rejected as not checked.
- We will reimplement a small piece of what formver-ts and tslaw already explore. We do that so the kernel of *this* repo is the one we can read, aimed at Effect's success, failure, and schema laws.
- A proof about the IR is not a proof about production Effect code. Receipts have to say that until a lowering is in scope and reviewed.
- Lean, Dafny, F\*, Why3, and Rocq stay on the shelf as tools we now know how to talk about. They are not dependencies.

## What would make us revisit

- The certificate language grows general induction, higher-order reasoning, or concurrency, and the checker is no longer an afternoon's reading. Then we emit Lean or Rocq for that fragment and keep our IR as the statement language. The kernel would become "Lean's kernel plus a small, reviewed translation," which is option A, taken only for the fragment that forced it.
- A checked Alethe or LFSC proof from cvc5 is smaller to trust than our own arithmetic checker. Then the external checker can replace the Farkas module. It does not replace the IR semantics.
- We need to verify a real Effect service with fibers, and modeling it as assumptions on every receipt makes the receipts useless. Then we add one fiber rule, with a soundness test, or we stop and say that program is out of scope.
- The author can read Lean comfortably and the IR semantics have settled. Revisit option A as a second checker, not as a rewrite, so the TypeScript kernel stays the one that prints the receipt.
