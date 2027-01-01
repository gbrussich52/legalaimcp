#!/usr/bin/env python3
# PUBLIC. Claude Opus 5.5, 2026-12-16: eval for the intake autopilot (docs/ops/intake-autopilot.md).
# Replays past submissions, with their real outcomes as labels, through the first stage of the autopilot
# (rules.triage) and the two email templates, and prints one score line per check.
#
# The labeled file holds submitters' domains and their own text, so it lives outside this public repo:
#   python3 -I scripts/intake/eval_intake.py /mnt/project-files/legalaimcp-intake-eval/past-submissions.json
# Rows dated before --holdout-from (default 2026-12-01) are the dev set; the rest are held out.
#
# What counts:
#   approved_never_rejected  every past approval reaches a model review or a person, never a rule reject. Must be 100%.
#   legal_vendor_gets_reason every real product in or near legal work that we declined (reject_legal) reaches a review that
#                            writes the reason, never a quiet drop. Must be 100%.
#   offtopic_not_mailed      one-off products with no legal use (reject_offtopic) get no email from the rules alone. Must be 100%.
#   spam_dropped_quietly     share of bulk or adult spam the rules drop with no email (higher is better).
#   spam_mailed              spam that would get an email from the rules alone. Must be 0.
#   templates_clean          rendered approval and rejection emails that pass mail.lint (no dashes, link, length).
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

try:
    import rules  # noqa: E402
except ImportError:  # baseline: before the autopilot existed every submission waited for a person
    rules = None
try:
    import mail  # noqa: E402
except ImportError:
    mail = None


def route(row, seen):
    if rules is None:
        return 'manual'
    return rules.triage(row, seen)['route']


def score(rows):
    seen = []
    out = {'approve': [], 'reject_legal': [], 'reject_offtopic': [], 'spam': []}
    for row in rows:
        r = route(row, seen)
        seen.append(row)
        if row['label'] in out:
            out[row['label']].append((row, r))
    approved_ok = sum(1 for _, r in out['approve'] if not r.startswith('reject'))
    vendor_ok = sum(1 for _, r in out['reject_legal'] if r != 'reject_quiet')
    offtopic_ok = sum(1 for _, r in out['reject_offtopic'] if r != 'reject_mail')
    spam_quiet = sum(1 for _, r in out['spam'] if r == 'reject_quiet')
    spam_mailed = sum(1 for _, r in out['spam'] if r == 'reject_mail')
    misses = [(row['id'], row['label'], row['name'], r) for lab in ('approve', 'reject_legal') for row, r in out[lab]
              if (lab == 'approve' and r.startswith('reject')) or (lab == 'reject_legal' and r == 'reject_quiet')]
    spam_left = [(row['id'], row['name'], r) for row, r in out['spam'] if r != 'reject_quiet']
    return {
        'approved_never_rejected': (approved_ok, len(out['approve'])),
        'legal_vendor_gets_reason': (vendor_ok, len(out['reject_legal'])),
        'offtopic_not_mailed': (offtopic_ok, len(out['reject_offtopic'])),
        'spam_dropped_quietly': (spam_quiet, len(out['spam'])),
        'spam_mailed': (spam_mailed, len(out['spam'])),
    }, misses, spam_left


def templates_clean():
    if mail is None:
        return (0, 5)
    samples = [
        mail.approval('Abstria', 'abstria'),
        mail.rejection('Hong Kong Company MCP', 'not_legal'),
        mail.rejection('VideoAny', 'site_unreachable', checked_on='2026-12-16'),
        mail.rejection('Amberbird AI', 'waitlist_only'),
        mail.rejection('JurisGrid', 'model', reason_text='It is a ranking site of legal tech providers, not a tool or an MCP server.'),
    ]
    return (sum(1 for s in samples if not mail.lint(s)), len(samples))


def main():
    argv = sys.argv[1:]
    holdout = '2026-12-01'
    if '--holdout-from' in argv:
        holdout = argv[argv.index('--holdout-from') + 1]
    path = next(a for a in argv if not a.startswith('--') and a != holdout)
    rows = json.loads(Path(path).read_text())['rows']
    rows.sort(key=lambda r: r['created_at'])
    for name, part in (('dev', [r for r in rows if r['created_at'] < holdout]), ('held_out', [r for r in rows if r['created_at'] >= holdout]), ('all', rows)):
        s, misses, spam_left = score(part)
        print(f'[{name}] ' + '  '.join(f'{k}={a}/{b}' for k, (a, b) in s.items()))
        if name == 'all':
            for m in misses:
                print('  MISS', *m)
            for m in spam_left:
                print('  spam left for review', *m)
    a, b = templates_clean()
    print(f'templates_clean={a}/{b}')


if __name__ == '__main__':
    main()
