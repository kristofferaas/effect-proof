# effect-proof

[effect-proof](.) is a formal verifier for [Effect](https://effect.website) programs, written in TypeScript. It is pre-alpha, in the research phase. The checker so far covers an IR program whose body is only `Succeed` or `Fail`, including the claim that the program never fails with a named error tag.

The model is [Anneal](https://github.com/google/anneal). Anneal takes a program, a specification (a precise statement of what the program should do), and a proof that the program meets that specification. A small trusted kernel checks the proof. The run ends in a receipt: what was proved, what was assumed, and what is wrong. We want that shape for Effect, built in public, one small step at a time, by someone who is learning formal verification.

## Status

Pre-alpha. Steps 1 and 2 of the roadmap run: an IR program of `Succeed` or `Fail`, a spec in its own claim file, and a receipt. Step 2 walks the program and checks whether it can fail with a named tag such as `DbError`. The next work is step 3.

## Try it

From the repository root, after installing dependencies:

```sh
npm ci
npm run demo
```

That checks four toy programs and prints a receipt for each. [always-ready](examples/always-ready.program.json) succeeds with `"ready"`, and the claim that says so is proven. [not-success](examples/not-success.program.json) is a `Fail`, but its [claim](examples/not-success.claim.json) says it succeeds, so the receipt is rejected and the outcome is under `wrong`. [timeout](examples/timeout.program.json) fails with `"Timeout"`, and the [claim](examples/timeout.claim.json) that it never fails with tag `DbError` is proven by walking the error tags. [db-fail](examples/db-fail.program.json) fails with `"DbError"`, so the same kind of [claim](examples/db-fail.claim.json) is rejected and that tag is the counterexample.

Each receipt has three sections: `proven`, `assumed`, and `wrong`. The assumption in this step is the kernel's own rules. The canned demo exits 0, because the rejected claims are part of the example. Checking your own files exits 1 when the receipt is not `verified`.

The same receipts as JSON:

```sh
npm run demo -- --json
```

One pair of files:

```sh
npm run demo -- examples/always-ready.program.json examples/always-ready.claim.json
```

```sh
npm run demo -- examples/timeout.program.json examples/timeout.claim.json
```

## Read next

- [Prior art](docs/prior-art.md), including how Anneal's kernel and receipt are described in Anneal's own docs
- [Decision 0001: approach](docs/decisions/0001-approach.md)
- [Roadmap](ROADMAP.md)
- [Weekly log](docs/weekly-log.md)

## License

MIT. See [LICENSE](LICENSE).
