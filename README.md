# effect-proof

[effect-proof](.) is a formal verifier for [Effect](https://effect.website) programs, written in TypeScript. It is pre-alpha, in the research phase. Nothing here checks a program yet.

The model is [Anneal](https://github.com/google/anneal). Anneal takes a program, a specification (a precise statement of what the program should do), and a proof that the program meets that specification. A small trusted kernel checks the proof. The run ends in a receipt: what was proved, what was assumed, and what is wrong. We want that shape for Effect, built in public, one small step at a time, by someone who is learning formal verification.

## Status

Pre-alpha. Research phase. The verifier is not started. The next work is step 1 of the roadmap.

## Read next

- [Prior art](docs/prior-art.md), including how Anneal's kernel and receipt are described in Anneal's own docs
- [Decision 0001: approach](docs/decisions/0001-approach.md)
- [Roadmap](ROADMAP.md)
- [Weekly log](docs/weekly-log.md)

## License

MIT. See [LICENSE](LICENSE).
