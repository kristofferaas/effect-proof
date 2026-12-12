# effect-proof

[effect-proof](.) is a formal verifier for [Effect](https://effect.website) programs, written in TypeScript. It is pre-alpha, in the research phase. The checker so far covers an IR program whose body is only `Succeed` or `Fail`.

The model is [Anneal](https://github.com/google/anneal). Anneal takes a program, a specification (a precise statement of what the program should do), and a proof that the program meets that specification. A small trusted kernel checks the proof. The run ends in a receipt: what was proved, what was assumed, and what is wrong. We want that shape for Effect, built in public, one small step at a time, by someone who is learning formal verification.

## Status

Pre-alpha. Step 1 of the roadmap runs: an IR program of `Succeed` or `Fail`, a spec in its own claim file, and a receipt. The next work is step 2.

## Try it

From the repository root, after installing dependencies:

```sh
npm ci
npm run demo
```

That checks two toy programs and prints a receipt for each. [always-ready](examples/always-ready.program.json) succeeds with `"ready"`, and the claim that says so is proven. [not-success](examples/not-success.program.json) is a `Fail`, but its [claim](examples/not-success.claim.json) says it succeeds, so the receipt is rejected and the outcome is under `wrong`.

Each receipt has three sections: `proven`, `assumed`, and `wrong`. The assumption in this step is the kernel's own rules. The canned demo exits 0, because the rejected claim is part of the example. Checking your own files exits 1 when the receipt is not `verified`.

The same receipts as JSON:

```sh
npm run demo -- --json
```

One pair of files:

```sh
npm run demo -- examples/always-ready.program.json examples/always-ready.claim.json
```

## Read next

- [Prior art](docs/prior-art.md), including how Anneal's kernel and receipt are described in Anneal's own docs
- [Decision 0001: approach](docs/decisions/0001-approach.md)
- [Roadmap](ROADMAP.md)
- [Weekly log](docs/weekly-log.md)

## License

MIT. See [LICENSE](LICENSE).
