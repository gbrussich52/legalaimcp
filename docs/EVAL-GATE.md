# Eval gate

The rule: **no change is kept unless a check that failed before it passes after it, and nothing else got worse. When the number stops moving, stop and report.**

This applies to every build, fix, feature, research answer and document, whoever runs it (a session, a thread, a scheduled loop, another tool). It exists because sessions have run for days adding code that fixed nothing. From Anthropic's "Automating eval design and hillclimbing" (claude.dev/blog) come only these: the case sources and their order, the cheapest grader, the judge rules and calibration, running the grader twice, noise smaller than the smallest gain, the cost-or-speed advice near the top, a random train/test split with fixes chosen from train only, one change per round, reverting when train rises and test is flat, a no-edit reflection step after a stall, keeping the best-on-test version, and not merging gains inside noise. **Everything else here is our own rule**, including every number (95%, 2 rounds, 6 rounds, 3 files), the revert-on-any-regression list, eval-fix rounds and checking the check. *(ours)* marks a few of them inline. Giani does not design evals; Claude does, every time, states the inputs it chose in the report, and brings back results.

## 1. Prove the problem before touching anything

1. **Pick or write the check first.** It must fail today on the exact problem *(ours)*. Cases, in the blog's order: production logs or transcripts (ask about retention and private data first), bug reports and support tickets, 5 to 10 cases written by hand, then cases generated from the codebase. Official samples and fixtures, where they exist, count as real cases *(ours)*. Write next to each case why it is hard.
2. **Cheapest grader that fits the output.** A script, test or validator when the answer is checkable. A model as judge when the output is open-ended, and then: a written list of checkable claims, a different model from the one that did the work, both versions shown blind in random order.
3. **Record a baseline.** Run the grader twice on the same output and confirm the verdict does not change; run the whole baseline at least twice, three times if anything is random *(ours)*. If runs disagree, fix the grader, the harness or ambiguous cases, or add cases, before any other work. The noise between runs must be smaller than the smallest gain you would act on.
4. **Check the check** *(ours)*. Break the thing on purpose once and confirm the check goes red. A check that cannot fail proves nothing. The blog calibrates a grader by grading a handful of cases and asking the user whether they would score them the same way. Here *(ours)*: Claude grades them, and shows three in the report so Giani can disagree in one line; he is not asked to design anything.
5. **Headroom.** If the baseline already scores about 95% or more, quality has little room: the blog says spend the rounds on cost or speed instead. Where a quality gap still matters, use a sharper measure (a miss count, an error count) whose target is zero *(ours)*.

## 2. One root cause per round

- Split the cases at random, fixed once: about half to work from (train), the rest held out (test). Look at test results only to judge, never to choose the fix. Keep expected answers where the code under change cannot read them.
- Each round fixes one root cause. No bundles, no "while I'm here".
- *(ours)* **A fix round never edits the check, its fixtures, its baseline or its grader.** Changing the measuring stick is its own round (an eval-fix round), with a stated reason, no product code in it, and proof that the score moved only because the stick got more accurate: anything that stops counting as a failure must also stop counting at all.
- Never edit a fixture or a test to get it green. Never paste failing cases into prompts or code.

## 3. Keep or revert

| Train | Test | Verdict |
|---|---|---|
| better | better | **Keep** |
| better | flat | **Revert** (overfit to the cases you looked at). *(ours)* Exception: test had no case of the kind fixed, so it could not move. Say so in the report |
| any | anything regressed (a pass now fails, a count rose, a case or check vanished, the denominator shrank) | **Revert** |
| flat | flat | **Stall.** Revert the change; it counts toward the stop rule |

Gains inside the noise are not gains. When the task ends, the code stays at the version that did best on test.

## 4. Stop rules

- **2 stalled rounds in a row: stop editing.** Do the reflection step: sort every remaining failure into eval bug, harness bug, run-to-run noise, real bug, or out of scope. No code in this step. Only real bugs go into later rounds; eval and harness bugs get an eval-fix round.
- *(ours)* Then at most one more round, at a new rung of `ESCALATION-LADDER.md` (project-claude). Flat again: **stop and report.**
- *(ours)* Hard cap: 6 rounds per task unless Giani raises it.
- The same file edited in 3 rounds with no gain: stop.
- A round that grows the code without moving the number is a stall even if tests pass.

## 5. Report (paste real output, no claims without it)

```
Eval: <what it measures>   Cases: <n> (train <n> / test <n>)
Baseline: <score> (runs agree: yes/no, noise <x>)
Final: <score>   Delta: <train>, <test> (with a confidence interval when runs vary)
Rounds: <kept> kept, <reverted> reverted, <stalled> stalled   Stopped because: <rule>
Left over: <failures by bucket: eval bug / harness bug / real / out of scope>
Merge? <yes, or no because the gain is inside noise>
```

## 6. Non-code work (research, facts, docs, emails, content)

- Every claim that matters names its source: document, section, page, link or file.
- A separate validator pass, in a fresh context that did not write the draft, reads each claim against its source and marks it supported, unsupported or contradicted.
- Ship only when every material claim is supported. Numbers are recomputed by a script, not retyped.
- The score is the count of unsupported or contradicted claims. Target zero. The same stop rules apply.

## 7. How this fits the rules we already have

- Tests try to disprove the work, as an expert and as someone doing chaotic things. Anything found becomes a case.
- Zero errors means a validator printed zero, not that someone said so.
- Every production bug becomes a permanent eval case.
- One PR per kind of change (security, speed, UX, evals). Lean CI: run the eval locally, paste the output in the PR; docs-only commits skip CI.
- A rule broken twice gets a check that enforces it.

## 8. Usage stop rule for long sessions and scheduled loops

Measure per round: wall clock, rounds, files and lines changed, the eval score, and tokens or cost where the tool shows them.

- **Long session:** stop and report when 2 rounds in a row gain less than the noise, when the round cap is hit, or when about 2 hours pass with no kept round.
- **Scheduled loop:** one pass per run. A loop whose last 3 runs changed nothing measurable pauses itself and reports. At most one open unmerged PR per loop; before starting, look for an open PR on the same problem and add to it.
- **Every report says what was spent:** rounds, time, and what the number did. No report, no next run.
