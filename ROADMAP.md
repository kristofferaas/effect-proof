# Roadmap

Each step ends in something you can run and show. The verifier grows only by these steps. Terms in italics are defined in [prior art](docs/prior-art.md) the first time this repo needs them. The approach is [decision 0001](docs/decisions/0001-approach.md).

1. **Done.** A command reads an IR program that is only `Succeed` or `Fail`, and prints a receipt with `proven`, `assumed`, and `wrong`. Teaches *specification* (the claim you wrote) and *receipt* (the report of the check). Run it with `npm run demo`.
2. **Done.** The claim is "this program never fails with tag `DbError`," checked by walking the two constructors. Teaches that Effect's error channel `E` is a type, and the walk is a separate proof about a model. Run it with `npm run demo`.
3. Each semantic rule has a test that fails if the rule is flipped to accept a failing program. Teaches *soundness* (a yes means the claim holds in the model) and the *trusted computing base* (these rules are trusted because nothing else checks them).
4. Add `FlatMap`, the sequencing behind `Effect.gen`, including "stop on the first failure." Teaches composition: a spec of the whole program follows from specs of the steps, under the sequencing rule.
5. Put the claim sentence beside the structured expectation the kernel checked, quoting the sentence unchanged. Specs are already a separate file. This step teaches the gap between the statement you hope you wrote and the statement the kernel checked.
6. A tiny loop or recursive counter must keep a stated property at every iteration, supplied as an *invariant* (a fact that is true before the loop and after each step). Teaches invariants, and that the kernel does not invent one for you.
7. A schema-shaped `Encode` then `Decode` on a finite set of values, with one example that round-trips and one that cannot. Teaches *refinement* (a decoded value is a narrower set than raw input) and that Schema's types do not prove `decode(encode(v)) = v`.
8. An external service is an assumption ("the clock returns a positive integer"), printed under `assumed`, and the run is `tainted` unless a flag allows it. Teaches assumptions, and that `R` names a dependency without specifying it.
9. Unsupported IR is `rejected`, with the constructor named under `wrong`. Teaches fail-closed checking: no rule means no proof, not a guess.
10. For a linear integer claim, an untrusted SMT solver may return a Farkas certificate or a counterexample. The kernel checks the certificate and refuses a bare `unsat`. Teaches SMT solvers, and the split between finding a proof and checking it.
11. A tactic, which is an untrusted program, may print certificate steps. A step that is not a kernel rule is rejected. Teaches tactics: search can be clever, and it still does not join the trusted base.
12. An untrusted front end lowers `Effect.succeed`, `Effect.fail`, and `Effect.gen` from one TypeScript file into the IR. The receipt says the proof is about the IR, and names the source file as input to that front end. Teaches the translation gap.
13. The same lowering is checked against running those Effect programs on the spec's finite inputs. A mismatch is `rejected`. Teaches that agreement on tests is not soundness, and that it does catch a front end that emits the wrong IR.
14. Verify one small public Effect function from an open-source repository, pinned by commit, and publish the receipt next to the IR. Teaches scope: which file, which commit, which claims, which assumptions.
15. Add a kernel rule only when it stays short and has a soundness test. Fibers, interruption, and defects stay assumptions or hard rejections until such a rule exists. Teaches keeping the trusted computing base small as the language grows.
