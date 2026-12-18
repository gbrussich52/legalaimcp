# Intake autopilot: approve or reject submissions and email the submitter

Code: `scripts/intake/`. Runs on Giani's Mac in the hourly intake loop. Nothing sends until `INTAKE_SEND=on`.

## What it does each hour

1. **decide** pulls pending submissions and sorts them.
   - A free local Python check (`rules.py`) drops spam and adult listings quietly. No email, no model.
   - A duplicate of an earlier submission follows the first one's result.
   - A site that does not load is rejected with the reason "site not reachable". No model.
   - Everything else gets a packet: the submitter's fields plus what the vendor's own pages say today (price lines included). Two separate model reviews read the packet. Approve or reject only when both agree. Any split or doubt is a hold for Giani.
2. **record** marks rejections in the database (only rows still pending) and queues the rejection email. Approvals go through the normal publish gate, and `record` prints the exact commands. The listing's vendor section is built from two files in the repo, not the database, so every approval needs both records in a PR:
   - `node scripts/admit-submissions.mjs PLAN.json --write-records` adds the quotes to `lib/catalog-reviews.json`.
   - `node scripts/realness.mjs --slug SLUG --write` adds the checks to `lib/catalog-realness.json`.
   - Open a PR with both files. After it merges, run `--sql` and apply it as `docs/catalog-review.md` says. The approval email waits until the page is live, so it waits for this too.
3. **mail** sends what is due:
   - Rejections wait 2 hours first, so there is time to stop one.
   - An approval email goes only after the listing page is live and shows the name.
   - Never twice to the same submission, one email per address per day, at most 10 per run, never to legalaimcp.com addresses or spam.

Every decision is saved in `~/.legalaimcp-intake/runs/<time>/decisions.jsonl`, and every email in `mail-log.jsonl`. The submission's notes get "Email sent <date>."

## Who does what, and what it costs

| Step | Runs on | Cost per submission |
|---|---|---|
| Spam and duplicate check | Local Python | Free |
| Page fetch and price lines | Local Python | Free |
| Review 1 | Claude Opus (`claude -p --model opus`) | On the Claude plan, no extra bill |
| Review 2 | Claude Sonnet, separate run | On the Claude plan, no extra bill |
| Email | Gmail SMTP as hello@legalaimcp.com | Free |

At API prices (Opus 5.5 $4 in and $20 out per million tokens, Sonnet 5.5 $2 and $10), two reviews of a packet of about 5,000 tokens come to roughly 5 to 15 cents. That is an estimate, and each run records the real figure (`cost_usd`) in decisions.jsonl. Spam never reaches a model, so most of the 110 past submissions would have cost nothing. A Grok second opinion can replace review 2 later; it needs an xAI API key and is not built.

## One time setup (Giani)

1. In Google Account, Security, App passwords, make one named "LegalAIMCP intake". Gmail must already send as hello@legalaimcp.com (it does).
2. Add to the Mac loop's environment, never to the repo:
   - `INTAKE_SMTP_USER` = the Gmail address that owns the hello@ alias
   - `INTAKE_SMTP_PASSWORD` = the app password
   - `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` (already there for the intake loop)
3. Make sure `claude` is signed in on the Mac (`claude -p "hi"` answers).
4. Add these three lines to the hourly loop, after the current intake check:

```
python3 -I scripts/intake/autopilot.py decide
python3 -I scripts/intake/autopilot.py record --live
python3 -I scripts/intake/autopilot.py mail --live
```

Without `INTAKE_SEND=on` the mail step only prints what it would send. Run it that way for a day and read the output.

## Turning on real emails

Set `INTAKE_SEND=on`. The first live run sends only approvals admitted on or after `INTAKE_MAIL_SINCE` (default today). To send Abstria's approval, run once with `INTAKE_MAIL_SINCE=2026-12-16`.

## How to stop or override

- **Stop one email:** add the submission id on its own line to `~/.legalaimcp-intake/hold.txt` within the 2 hour wait.
- **Stop all email:** remove `INTAKE_SEND=on`.
- **Change a decision:** set the row's status in Supabase. The mail step checks the current status before sending and skips anything that changed.
- **Holds:** decisions marked `hold` wait for Giani in the run's decisions.jsonl and are never emailed.

## The two emails

Approval, subject "{Name} is listed on LegalAIMCP":

```
Hello,

{Name} is now listed on LegalAIMCP:
https://legalaimcp.com/servers/{slug}

I wrote the listing from what your own pages say today, with exact quotes. If anything is wrong, reply with the page that shows it and I will fix it.

Thank you,
Giani Brussich
LegalAIMCP
```

Rejection, subject "Your LegalAIMCP submission: {Name}":

```
Hello,

I am not listing {Name}. {reason} {next step}

Thank you,
Giani Brussich
LegalAIMCP
```

Example with the most common reason:

```
I am not listing Acme. The directory covers tools for legal work, and I could not find a page on your site that says Acme is for lawyers, law firms or legal teams. If you publish one, send me the link and I will look again.
```

Each reason in `mail.py` has its own next step: not legal, site not reachable, claims not backed by the site, waitlist only, not a product. The reviewers may also write a short reason of their own, which ends "If I have this wrong, reply with the page that shows it and I will look again." Every email must pass the same checks before it sends: no dashes, no links in a rejection, no stock phrases, under 110 words.

## Checking it still works

```
python3 -I -m unittest discover -s scripts/intake -p 'test_*.py'
python3 -I scripts/intake/eval_intake.py <labeled past submissions JSON>
```

The labeled file holds submitter text, so it stays out of this public repo. Results on Dec 16, 2026 (110 past submissions, run twice, same both times):

| Check | Before | After |
|---|---|---|
| Approved listings never rejected | 40 of 40 | 40 of 40 |
| Legal vendors get a reason | 10 of 10 | 10 of 10 |
| Off topic submissions not emailed as legal | 13 of 13 | 13 of 13 |
| Spam dropped without a model | 0 of 37 | 33 of 37 |
| Spam emailed | 0 | 0 |
| Email templates pass the checks | 0 of 5 | 5 of 5 |

The other 4 spam rows go to the model review. More rule words would only fit those names, so tuning stopped there.
