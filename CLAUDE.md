# legalaimcp

Read `README.md`, `MAP.md` and `LESSONS.md` first.

<!-- eval-gate v1 -->
## Eval gate (every change, every task)

Full rule: [`docs/EVAL-GATE.md`](docs/EVAL-GATE.md). Same text in every repo. In short:

- **Before changing anything**, name the check that fails today on the problem and record its baseline (run twice). No failing check, no change.
- **One root cause per round.** Rerun. Keep only if held-out cases improved too and nothing regressed. A fix round never edits its test, fixtures, baseline or grader; that is a separate eval-fix round.
- **2 rounds in a row with no measurable gain: stop editing.** Sort what's left (eval bug, harness bug, noise, real, out of scope) and report. Hard cap 6 rounds per task.
- **Docs, research and posts:** every claim sourced; a separate validator pass checks each one; ship at zero unsupported.
- **Report with real output:** baseline, final, rounds kept and reverted, why it stopped, what it cost.
- **This repo's check:** `npm test`, plus `npm run catalog:verify` for catalog changes.
