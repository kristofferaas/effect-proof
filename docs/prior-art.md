# Prior art

This note records what we read before choosing an approach. It is a survey, not a design. The decision is in [0001](decisions/0001-approach.md).

Words used below, the first time they matter:

- A **specification** (spec) is a precise statement of what a program should do.
- A **proof** is an argument that the program meets the spec. A machine can check it.
- A **kernel** is the small program that checks proofs. If the kernel is wrong, a "yes" can be a lie.
- The **trusted computing base** (TCB) is everything you must trust because nothing else checks it: the kernel, the meaning you assign to the program, and any assumption you accept without proof.
- **Soundness** means: if the checker says the spec holds, then it holds in the model you wrote down. It does not mean the model matches the running program, and it does not mean the spec is what you wanted.
- A **verification condition** is a logical formula produced from the program and the spec. If the formula is true, the spec holds.
- An **SMT solver** (satisfiability modulo theories) answers questions like "is there a value that makes this formula true?" Theories here include things like integer arithmetic. `sat` means "yes, here is an example." `unsat` means "no such value." For a claim "this spec always holds," a checker asks whether any input breaks it. `unsat` is the answer you want, and it is only as trustworthy as the solver unless a separate checker reads a proof.
- A **tactic** is a program that searches for a proof. The kernel still has to check the proof the tactic builds.
- A **receipt** is the report a verifier prints: what was proved, what was assumed, and what is wrong.

Links were read in December 2026. Anneal in particular is changing quickly. Where a document says a piece is still a target design, this note says so.

## Anneal, the model for this repo

[Anneal](https://github.com/google/anneal) is Google's formal verifier for Rust. The [README](https://github.com/google/anneal/blob/main/README.md) states the shape we are copying: a **program**, a **specification**, and a **proof**, checked against each other, then a human-readable **receipt** of what has been proved, what is assumed, and what is not correct. The same README warns that Anneal is alpha software. It is a useful oracle for bugginess, and not yet a trustworthy oracle for correctness.

### What the check trusts

[PRINCIPLES.md](https://github.com/google/anneal/blob/main/PRINCIPLES.md) states the promise in one sentence. If the code in the TCB audit log is correct, its assumptions are valid, and Anneal emits no errors, then the code is sound and satisfies any stated specifications. "Sound" there means free of undefined behavior, even when the user wrote no spec of their own. Specs beyond that are only as strong as what was written.

[How Anneal earns your trust](https://github.com/google/anneal/blob/main/docs/how-anneal-earns-trust.md) separates finding a proof from checking it. Obligations are theorems in [Lean 4](https://lean-lang.org/doc/reference/latest/External-Kernels/). Lean's kernel is a small checker for a core type theory. The elaborator and tactics can be large. They must still produce a term the kernel accepts. Anneal adds **statement-origin separation**: every symbol in a top-level theorem statement has to come from `trusted/`, Lean's pinned foundation, the captured Rust program, or the crate's reviewed spec modules. It must not come from proof libraries or user proof modules. A buggy tactic can make verification fail. It should not be able to change what the theorem says.

That document is explicit about what the kernel does **not** guarantee. A checked proof term shows that the term proves the stated theorem. It does not show that the theorem matches what `rustc` compiled, that untrusted code did not subvert Lean before the kernel ran, that Anneal's model of Rust matches Rust, or that the spec matches human intent.

The README puts the soundness-critical code under [`trusted/`](https://github.com/google/anneal/tree/main/trusted), in four parts:

1. **Compiler-to-MIR capture.** After a pinned `rustc` has typechecked and borrow-checked, a thin translator copies Rust's mid-level IR (MIR) into Lean data. It also records target layout, features, panic strategy, and overflow checks. The point of keeping this "mindless" is that a clever translation could silently change what the program means, and that translation would sit inside the TCB.
2. **Boundary and specification auditing.** This blocks ways to skip the kernel: `sorry` (a hole left in a proof), custom axioms, `native_decide`, compiler overrides, and namespace tricks. Spec modules are parsed against an allowlist before Lean elaborates them.
3. **Orchestration and receipt integrity.** This ties together staging, the compiler invocation, sandboxing, and the receipt, so assumptions and scope show up in the audit log.
4. **Mechanized MIR semantics.** This is the meaning of the captured MIR, and the top-level theorems. A wrong step rule is a soundness bug.

[THREAT_MODEL.md](https://github.com/google/anneal/blob/main/THREAT_MODEL.md) draws the human-review line. A reviewer is asked to read two surfaces: the stated specifications (what you meant to prove) and the TCB audit log (what is trusted with no proof). Proof scripts and verified implementation bodies that do not define specs or assumptions are outside that review, on purpose.

On newer Lean versions, Anneal can replay proof terms in independent kernels (`nanoda` and `con-ron`). The README's footnote says this is implemented on `main` as an opt-in for unpinned Lean (`v4.35.0+`). The official Lean distribution documents those kernels, plus `lean4lean` and `con-leche`, in [External Kernels](https://lean-lang.org/doc/reference/latest/External-Kernels/).

### Pipeline, with the project's own caveat

[docs/architecture.md](https://github.com/google/anneal/blob/main/docs/architecture.md) describes a three-stage pipeline and warns that Anneal is under active development. Entries marked planned are later layout, and parts of that document may be aspirational or stale.

The three stages, as that document states them:

1. **Mechanical capture** (`trusted/rustc-capture/`). A version-specific `rustc` driver transcribes runtime MIR, plus layout and constant metadata, into Lean data (`Mir.lean`) and a proof script (`Proof.lean`). No semantic normalization in Rust. Unsupported cases fail closed (they are rejected, not guessed).
2. **Shared MIR, verification semantics, and a reference anchor** (`trusted/lean/`, `trusted/correspondence/`, pinned `vendor/`). An auditable Lean AST and an operational semantics state the crate and proof-unit obligations. A repository CI check, not the per-crate user command, is supposed to relate that semantics to a pinned reference model (`vendor/lean-miri/`).
3. **Correspondence proofs and the proof engine** (`theory/`, `correspondence/`). These are checked by replaying them in the standalone kernel. They are not themselves the thing a user has to trust term by term, because a bad proof fails the kernel. The human-audited semantic surface the document lists is the reference model, the correspondence interface, and the outer theorem boundary of Anneal's own semantics. Step rules inside that semantics are intended to be certified by the correspondence proof rather than by reading every rule.

The README also says that, on `main`, kernel-checked refinement against `lean-miri` covers a pointer-free scalar profile (Profile v1). Profile v2 (borrowed slices, arrays, raw pointers) is not yet universally bridged. **Refinement** here means: every behavior of the reference model is allowed by Anneal's model, so a proof about Anneal's model still covers the reference. That is the direction required for soundness. The other direction (Anneal's model shows everything the reference can do) is a separate, completeness-shaped claim, and Anneal treats it as such.

### What the receipt looks like

The human-facing description is the README's: proved, assumed, and not correct. [PRINCIPLES.md](https://github.com/google/anneal/blob/main/PRINCIPLES.md) adds the TCB audit log as the list of code and assumptions the result depends on. A result with errors is not a success. Development flags that skip checks are required to label the result tainted.

The machine-readable artifact used by current tooling is **Receipt Schema v3** JSON, written by `cargo anneal verify --format json` or `--receipt-out`. The untrusted ledger in [`tools/anneal-spec/obligations/README.md`](https://github.com/google/anneal/blob/main/tools/anneal-spec/obligations/README.md) reads that JSON and says so: it re-checks no proof and does not validate receipt integrity. Validation is `cargo anneal inspect`. From that ledger's description, a receipt carries at least:

- a scope (`scope.kind` of `crate` or `selected_unit`)
- taint reasons, including `sorry_in_proof`
- `assumptions` and `deferred` entries
- an audit record whose `canonicalRoot` names the theorem that was replayed
- optional excluded traits and items, which are unverified assumptions when traits such as `Debug` are left out of a crate capture

A function is `proven_closed` only when a verified receipt selects it and discloses no extra condition. `sorry`, an axiom outside a small foundation allowlist (`propext`, `Quot.sound`, `Classical.choice`), or an audit that did not replay the proof in the kernel, drops the function to `deferred`. Profile v2 results stay conditional because the model discloses gaps such as unbridged semantics. The same file says every result also rests on assumptions that are not repeated per function, including faithful compiler capture and the gap between verified MIR and the deployed binary.

A merged change to the human card ([PR 353](https://github.com/google/anneal/pull/353)) classifies successful whole-crate receipts as `[OK]`, `[SCOPED]` when traits are excluded, or `[TAINTED]` when exclusion metadata is malformed. Headlines in that change include `CRATE VERIFIED`, `CRATE VERIFIED WITH EXCLUDED TRAITS`, and a partial-coverage variant. This survey did not run Anneal, so those badge names are taken from that change's description of the renderer, not from a receipt we produced.

[docs/extending/build-systems-and-receipts.md](https://github.com/google/anneal/blob/main/docs/extending/build-systems-and-receipts.md) describes a further split as **target** Receipt v3 design, not as something this survey executed: `kernel_verdict` is `verified`, `tainted`, or `rejected`, and elaboration containment is a separate field (`self_execseal_in_process`, a split-action sandbox, an external executor the binary did not verify, or `none`). Unsandboxed elaboration is a taint (`unsandboxed_elaboration`). Treat that page as design notes.

Specs today are not yet inline Rust. The README says they live out of line in Lean modules, with an untrusted Rust-syntax lowering tool in `tools/anneal-spec/`.

## Lean 4

[Lean 4](https://lean-lang.org/doc/reference/latest/External-Kernels/) is a proof assistant and a programming language. Users write definitions and proofs with a large elaborator, tactics, and macros. Those are translated into a small core type theory. The kernel typechecks that core. Independent kernels (`nanoda`, `lean4lean`, `con-leche`, `con-ron`) can recheck an exported NDJSON file of declarations. `con-leche` has a machine-checked argument that an environment it accepts has a model in set theory, so it does not accept a proof of `False`.

**How proofs get checked.** The kernel checks a proof term. Tactics are untrusted if their output is rechecked.

**Size of the trusted base.** The kernel is the intended TCB for pure Lean theorems, plus the statement you asked it to prove, plus any axioms you added. A verifier *built on* Lean, such as Anneal, has a larger TCB: capture, semantics, and the audit harness. Lean itself does not know Rust or Effect.

**Connection to Effect.** We could emit Lean from a small Effect IR and let Lean's kernel be our kernel. That is Anneal's route. It is available later. It is a poor first step for an author who is new to this subject, because the proof language, the elaborator, and the toolchain are a second system beside TypeScript.

**Pros.** The kernel story is the one we want to copy. Independent checkers exist. Induction and any spec we can state in type theory fit.

**Cons.** Lean is a new language for this repo's author. Defining Effect inside Lean, including fibers, interruptions, and the runtime, is a semantics project of Anneal's size. We would not have a runnable toy in this repository for a long time.

## Dafny

[Dafny](https://github.com/dafny-lang/dafny/blob/master/docs/DafnyRef/Introduction.md) is a programming language with specs built in: preconditions, postconditions, frames (what a method may read and write), and termination metrics. The reference manual says the verifier translates the program to verification conditions and checks them with [Boogie](https://github.com/boogie-org/boogie) and an SMT solver, typically Z3. The same tool also compiles a verified program to executable code. Ghost state is used for the proof and erased from that compilation.

**How proofs get checked.** Dafny and Boogie generate formulas. Z3 is asked whether they are true. There is no small kernel rechecking a proof term in the default path. Hints and lemmas steer the solver.

**Size of the trusted base.** Dafny's translator, Boogie, and the SMT solver. That is large.

**Connection to Effect.** An Effect subset could be translated to Dafny methods. [LemmaScript](https://docs.lemmascript.org/design/) already translates a pure TypeScript fragment to Dafny (and to Lean). Its design page says `await` is not supported yet, and it excludes `this`, prototypes, `any`, and closures over mutable state.

**Pros.** Specs sit next to code. Automation is strong for the right-shaped obligations. A person can learn preconditions and postconditions here without learning a kernel calculus.

**Cons.** The translator plus Z3 is the checker. A bug in either can accept a false spec. Effect's error channel, requirements, and fibers do not match Dafny's method model without a semantics we would still have to write and trust. The author would write or read Dafny, not Effect.

## F\*

[F\*](https://fstar-lang.org/) is a functional language with dependent types and effects. You state a property in the type, and F\* tries to prove it. The [SMT chapter](https://fstar-lang.org/tutorial/book/under_the_hood/uth_smt.html) of the tutorial says F\* relies on Z3, encoding goals as SMT-LIB. The search is undecidable, so success depends on heuristics. F\* also has tactics (Meta-F\*). Programs can be extracted to OCaml or F#, and a subset to C.

**How proofs get checked.** The F\* type checker asks Z3. Tactics can build proofs too. The usual automated path trusts the encoding and the solver's answer.

**Size of the trusted base.** The F\* checker and Z3, plus whatever extraction you then trust if you run the extracted code. A proof about an F\* model of Effect would not, by itself, be a proof about TypeScript.

**Connection to Effect.** Effect and F\* both track effects in types. The analogy is useful for learning. An extraction or embedding path would still be a translation we trust.

**Pros.** Effects and specs live in one type system. The Effect author will recognize the idea of "the type says what the computation may do."

**Cons.** F\* is another language. Z3 timeouts are part of normal use. The TCB is not a small kernel. Nothing in F\* today reads an Effect program.

## Rocq (formerly Coq)

The [Rocq Prover](https://rocq-prover.org/about) is an interactive proof assistant, formerly called Coq. It implements Gallina on top of the Calculus of Inductive Constructions. The [core-language manual](https://rocq-prover.org/doc/v8.20/refman/language/core/index.html) (still titled for Coq 8.20 on that site) says users build proof terms with tactics, and the kernel is the type checker that verifies those terms. That split is the de Bruijn criterion: trust a small checker, not the search procedure. Rocq can extract programs to OCaml or Haskell.

The kernel is smaller than the rest of Rocq, and it is still a real program. A verified reimplementation exists for a specified fragment ([MetaCoq's type checker](https://rocq-prover.org/papers/correct-and-complete-type-checking-and-certified-erasure-for-coq-in-coq)), precisely because the OCaml kernel has had critical bugs.

**How proofs get checked.** The kernel typechecks a term whose type is the theorem.

**Size of the trusted base.** The kernel, the statement, and any axioms. Tactics and plugins are outside it when their terms are rechecked.

**Connection to Effect.** Same shape as Lean: we could emit Rocq from an IR. [Why3](https://www.why3.org/) can already hand some goals to Rocq. We would still trust the translation into Rocq.

**Pros.** The kernel idea is old and documented. Extraction exists. Interactive proofs can handle arguments SMT will not find.

**Cons.** The learning jump is at least as large as Lean. Tactic proofs are hard to read. This repo's author would be learning Rocq instead of learning the ideas on Effect programs.

## Why3

[Why3](https://www.why3.org/) is a platform for deductive verification. Its language, WhyML, is used both as a programming language (extractable to OCaml) and as an intermediate language for other verifiers. Why3 generates verification conditions and sends them to external provers. The homepage lists SMT solvers (Alt-Ergo, Z3, cvc5, and others) and proof assistants (Rocq, Isabelle/HOL, PVS). Creusot (Rust), Frama-C, and SPARK are among the tools built this way. A [formalization of core Why3 in Rocq](https://dl.acm.org/doi/10.1145/3632902) exists because that translation is large enough to worry about.

**How proofs get checked.** Whichever prover discharges the goal. An SMT `unsat` is trusted unless the goal is replayed in a proof assistant. Replaying in Rocq moves the logic check into Rocq's kernel, and leaves Why3's translation in the TCB.

**Size of the trusted base.** Why3's VC generator plus the prover that said yes. The Rocq formalization covers a logic fragment and some transformations, not the whole tool.

**Connection to Effect.** Why3 is a plausible intermediate language if we outgrow hand-written certificates. It is a backend, not a place to write Effect.

**Pros.** One IR can target many provers. We would not marry a single SMT solver. The "verifier is a compiler into logic" lesson is the right long-term shape.

**Cons.** Why3 and WhyML are another stack. Trusting it on day one means trusting a large VC generator we did not read. Effect's runtime is not a WhyML program.

## Z3

[Z3](https://github.com/Z3Prover/z3) is a theorem prover from Microsoft Research. Its default input is [SMT-LIB 2](http://smtlib.cs.uiowa.edu/). It decides (or searches) combinations of theories: booleans, arithmetic, arrays, bit-vectors, datatypes, quantifiers. Dafny, F\*, and many of the TypeScript tools below call it.

**How proofs get checked.** Most clients trust the `unsat` answer. Z3 can produce proof objects, but those objects need their own checker before the solver leaves the TCB. A wrong `unsat` is a soundness bug for every tool that trusts it.

**Size of the trusted base.** If you trust `unsat`, all of Z3. That is a large C++ program.

**Connection to Effect.** Good at obligations in integer arithmetic, bit-vectors, and equality once a program has been turned into formulas. Bad at "what does `Effect.gen` mean?" That meaning has to be written by us. Z3 does not understand fibers, schemas, or TypeScript.

**Pros.** Fast feedback and counterexamples (`sat` gives a model). Easy to call. The right tool for "find a breaking input."

**Cons.** Putting Z3 inside the kernel makes the kernel huge. Quantifiers make answers unpredictable. We should use it to *propose* proofs or counterexamples, and accept a proof only when our kernel checks a certificate.

## cvc5

[cvc5](https://cvc5.github.io/) is an SMT solver, the successor of CVC4. Its [proof documentation](https://cvc5.github.io/docs/cvc5-1.2.1/proofs/proofs.html) says it produces proofs in a calculus called CPC, and can print them as CPC, Alethe, LFSC, or DOT (DOT is only a picture). Why3 lists cvc5 as a backend. [tsc-laws](https://github.com/Jordan-Hall/tsc-laws) uses cvc5 plus an external checker when asked to certify.

**How proofs get checked.** Same as Z3 if you trust `unsat`. Better if you emit Alethe or LFSC and run a proof checker. That checker then joins the TCB, unless it is itself verified.

**Size of the trusted base.** The solver, or the solver plus a proof checker, or only the proof checker if the solver is untrusted and the checker is small. Alethe and LFSC checkers are not "an afternoon of TypeScript."

**Connection to Effect.** Same role as Z3: an untrusted proof producer for the fragment we know how to certify. Prefer cvc5 when we want a printed proof. Prefer a tiny certificate format we check ourselves while the fragment is small (linear arithmetic), so the checker stays readable.

**Pros.** Proof output is a documented feature, not an afterthought. Counterexamples still come back on `sat`.

**Cons.** A general proof checker for CPC is a second kernel. We should not adopt it until our own checker is the thing limiting us.

## TypeScript and JavaScript verifiers we could actually find

These are the attempts we found with a public artifact. None of them verify Effect. They still show the traps.

### Refined TypeScript (RSC / refscript)

[PLDI 2016 paper](https://dl.acm.org/doi/10.1145/2908080.2908110) and [UCSD-PL/refscript](https://github.com/UCSD-PL/refscript). A refinement type system for TypeScript: types carry predicates, such as "this array index is in bounds." The checker translates programs to an intermediate form and asks Z3. The repo builds with Haskell Stack and expects a Z3 binary.

**How proofs get checked.** Type checking plus Z3.

**Trusted base.** The refinement checker and Z3.

**Connection.** Shows that a slice of TypeScript can carry specs. It does not know Effect. The project is a 2016 research prototype.

**Pros.** Specs are types. The paper treats mutability and control flow, which a naive "pure functions only" story skips.

**Cons.** Not maintained as a tool we can sit on. Trusts Z3. Refinement fragments are limited to what the SMT encoding decides.

### Safe TypeScript

[MSR-TR-2014-99](https://goto.ucsd.edu/~pvekris/docs/safets-tr.pdf). A compiler mode that makes TypeScript's types sound by stricter static checks and leftover runtime checks. The theorem is about type safety of the compiled JavaScript, not about functional specs.

**How proofs get checked.** This is a type system plus runtime checks, not a proof checker for user specs.

**Trusted base.** The Safe TypeScript compiler, if you rely on it for type safety.

**Connection.** Useful as a warning. Effect's `E` and `R` are TypeScript types. A sound type system would make those types mean something at runtime. Safe TypeScript is not that system for current `tsc`, and it does not prove "this schema round-trips."

**Pros.** Takes the JavaScript interop problem seriously.

**Cons.** Different goal from this repo. Research compiler, not a spec language.

### esverify

[esverify.org](https://esverify.org/) and the [2019 paper](https://doi.org/10.1145/3310232.3310240). A verifier for a JavaScript subset. Specs are preconditions, postconditions, assertions, and loop invariants. Unsupported syntax is rejected. Verification conditions go to Z3 or CVC4 after a bounded instantiation strategy meant to keep the search predictable. The paper says a soundness argument for the core is formalized in Lean. The site still lists TypeScript as future work.

**How proofs get checked.** SMT on the generated conditions. The site says counterexamples are re-run as JavaScript to tell a real bug from a false alarm.

**Trusted base.** The VC generator and the solver. The Lean proof is about the paper's calculus, not a check of each user program.

**Connection.** The "reject what you do not model" rule is one we want. The language is JavaScript, not Effect, and the site calls the tool a research prototype.

**Pros.** Fail closed. Counterexamples you can run. Honest about higher-order functions being hard.

**Cons.** Trusts the solver. No TypeScript, no Effect, no receipt that separates assumed from proved.

### tslaw

[Joshua-Wright76/tslaw](https://github.com/Joshua-Wright76/tslaw). You write ordinary TypeScript plus `law(...)` claims, in a file marked `"use verified"`. The tool typechecks a strict subset, checks that the file stays in a pure terminating dialect, translates to SMT-LIB, and asks Z3 whether any input falsifies the law. `sat` comes back as a counterexample.

The README's "What PROVED means" section is the important part. A proved law is a claim about the mathematical model. The tool does not check that the law says what you meant. `law` is erased at runtime. Callers outside the verified subset are not checked. The verifier itself is trusted: the translation, `tsc`, and Z3. The project calls itself an early prototype and says it has had soundness bugs.

**How proofs get checked.** Z3's `unsat`.

**Trusted base.** tslaw's translator, the TypeScript checker, and Z3.

**Connection.** Closest "stay in TypeScript" workflow. Laws look like tests. There is no Effect in the dialect (no `Effect.gen`, no services).

**Pros.** The author of an Effect program can read the input. Counterexamples are concrete. The README is honest about the TCB.

**Cons.** The TCB is the whole translator plus Z3. That is the opposite of Anneal's small kernel. A soundness bug in the translator prints PROVED for a false law.

### tsc-laws

[Jordan-Hall/tsc-laws](https://github.com/Jordan-Hall/tsc-laws). Laws in TypeScript, checked with Z3 where the fragment allows, and with property tests otherwise. The README describes refinement types, loop invariants, induction, `requires` / `ensures`, and a `--certify` mode in which cvc5 writes a proof and Carcara checks it.

**How proofs get checked.** Z3, or a cvc5 proof checked by Carcara, or tests for the rest. The result is supposed to say which one happened.

**Trusted base.** For a certified run: the translator plus the proof checker. For a Z3 run: the translator plus Z3. For a test run: nothing is proved.

**Connection.** Useful precedent for labeling *how* a claim was discharged. We need that on the receipt. The input is still not Effect.

**Pros.** Mixed proof and test, with the difference recorded. A path to checked SMT proofs.

**Cons.** Young. The certificate checker is an external tool we would be adding to the TCB. Property tests must not be printed as proofs.

### LemmaScript

[Design notes](https://docs.lemmascript.org/design/). TypeScript with `//@` spec comments, extracted to Dafny (primary) or Lean. The design page argues that verifying a *model* while shipping different code hides bugs in the gap, so it wants the verified artifact to come from the TypeScript you run. The supported fragment is a pure core. `await` is listed as not yet supported. `any`, classes, and mutable closures are excluded.

**How proofs get checked.** Dafny's or Lean's checker, after extraction.

**Trusted base.** The extractor, plus Dafny/Boogie/Z3 or Lean's kernel. Lean is the smaller logic TCB. The extractor is trusted either way.

**Connection.** A direct warning for us. Effect code is full of `await`-shaped sequencing (`Effect.gen`) and service requirements. LemmaScript does not cover that, and its authors already treat the extractor gap as the main risk.

**Pros.** Stays syntactically close to TypeScript. Can grow into a real prover instead of only SMT.

**Cons.** Two languages in the loop. Effect is outside the fragment. We would trust a large extractor on day one.

### formver-ts

[n3m6/formver-ts](https://github.com/n3m6/formver-ts). A build-time checker for a small pure TypeScript subset. Specs are JSDoc `@pre` and `@post`. Z3 searches for a **Farkas certificate** (a bundle of coefficients showing a system of linear inequalities is impossible). A trusted kernel then checks the function, as a term, against the dependent type the spec denotes. The README says nothing counts as verified until the kernel accepts it, and that an SMT-only success is reported separately from a certified one.

**How proofs get checked.** The kernel checks a term. Z3 only proposes a certificate.

**Trusted base.** The kernel and the meaning of the subset. Z3 is outside the trust of a certified result.

**Connection.** This is the nearest existing design to the decision in [0001](decisions/0001-approach.md): a small kernel in the TypeScript ecosystem, SMT as an untrusted helper, fail closed on the rest. It has no Effect, no schema laws, and no receipt aimed at a learner. The fragment is pure functions.

**Pros.** Finding and checking are split. The certificate for linear arithmetic can be small enough to recheck by hand.

**Cons.** Someone else's early kernel, aimed at a different language fragment. We should copy the shape, not take a dependency on it as our TCB.

### TypeScript itself

The [TypeScript design goals](https://github.com/microsoft/TypeScript/wiki/TypeScript-Design-Goals) list, as a non-goal: apply a sound or "provably correct" type system. The goal is a balance between correctness and productivity. `any`, type assertions (`as`), and some assignability rules let a value cross a type the programmer wrote down. Effect's channels are TypeScript types, so they inherit that.

## Effect's own guarantees

Effect's docs describe the type as `Effect<Success, Error, Requirements>` ([The Effect Type](https://effect.website/docs/v4/getting-started/the-effect-type)). An effect is a description of a computation. Building one does not run it. The three parameters, abbreviated `A`, `E`, and `R`, mean:

- **Success (`A`).** The value type if the effect succeeds.
- **Error (`E`).** The expected failures. `Effect.fail` puts a value in this channel. If `E` is `never`, the type checker sees no typed failure, because no value has type `never`.
- **Requirements (`R`).** Services that must be present in a `Context` before the effect can be run. If `R` is `never`, no service is required.

### What `E` proves

[Two Types of Errors](https://effect.website/docs/v4/error-management/two-error-types) and [Expected Errors](https://effect.website/docs/v4/error-management/expected-errors) say callers can see typed failures and recover with operators such as `Effect.catch`. [Using Generators](https://effect.website/docs/v4/getting-started/using-generators) says `Effect.gen` stops at the first failure from `yield*` and returns that failure.

That is a real guarantee about the *types of the description*, under the assumptions TypeScript is already making. It is not a proof that a running program never fails, and it is not a proof about the value in `A`.

What it does not prove:

- **Defects.** [Unexpected Errors](https://effect.website/docs/v4/error-management/unexpected-errors) says defects (`Effect.die`, thrown exceptions inside callbacks such as `Effect.sync`) are kept in the runtime `Cause` and do not appear in `E`. An effect typed with `E = never` can still die. `Effect.catch` does not catch defects. `Effect.orDie` turns typed failures into defects and erases them from `E`.
- **Interruptions.** The same pages say interruptions are also outside `E`.
- **Which failure actually happens.** The type `E` is an upper bound the type checker believes. It does not prove that a branch is reachable, that a branch is dead, or that a particular tag is impossible for every input. A function can be typed as failing with `UserNotFound | DbError` and, for some inputs, always succeed. The type allows the failure. It does not require it.
- **Runtime type breaks.** A JavaScript caller, `any`, or `as` can supply a value that is not an `E`. The TypeScript design goals, cited above, say the type system is not claimed to be sound.
- **The meaning of the success value.** `Effect<number, never, never>` does not say the number is non-negative, unique, or related to the input.

### What `R` proves

The type page says `R` is the contextual data the effect needs. Providing those services is a type error to skip. `R` does not say the service implementation meets a spec. Any value of the service's type will do, including one that fails, dies, or returns the wrong answer.

### What Schema proves

[Schema](https://effect.website/docs/v4/schema/introduction) describes data: decoding `Encoded` to `Type`, encoding back, and checking that a value matches. `decodeEffect` / `encodeEffect` are effects that can fail with a schema issue and can require services ([SchemaParser](https://effect.website/docs/v4/api/effect/SchemaParser)). The type of a codec records those directions.

The same introduction states a desired law, `decode(encode(value)) ≈ value`, and then says the property is not guaranteed. Some transformations normalize or drop information on purpose. So Schema gives you a runtime checker and a type for its result. It does not prove round-trip, idempotence, or "every bad input is rejected." Those are specs. They are the sort of claim this project can start with.

### What we can reuse, and what we must not pretend

Effect has already done the work of making expected failure and required services visible in types. A verifier should take a well-typed Effect program as its starting point, not re-prove that `yield*` is a method call. The claims worth proving sit beyond that: a particular error tag is unreachable, a defect is unreachable, a success value meets a predicate, a service is only used through its spec, a schema round-trips on a stated set of values.

The typechecker is not our kernel. It is a front end we can use, and a TCB we must name if a receipt says "we assumed `tsc` accepted this file."
