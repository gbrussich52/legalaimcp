#!/usr/bin/env python3
# PUBLIC. Claude Opus 5.5, 2026-12-16: the intake autopilot. One run takes every pending submission through
#   1. rules.triage      free, offline: drops obvious bulk or adult spam with no email
#   2. checks            free: fetches the vendor's site and records what loads, what it says, prices it shows
#   3. two reviews       independent model reads of the same packet (default: Claude Opus, then Claude Sonnet,
#                        through the `claude` CLI on Giani's plan); approve or reject only when both agree
#   4. record            rejections go to the database with their reason; approvals become an admission plan for
#                        scripts/admit-submissions.mjs (the publication gate still checks every quote)
#   5. mail              a short email from hello@legalaimcp.com: a rejection after a wait so a person can stop it,
#                        an approval only once the listing page is live. Off unless INTAKE_SEND=on.
# Usage and setup: docs/ops/intake-autopilot.md. Python 3.10+, standard library only.
import argparse
import datetime as dt
import hashlib
import html
import json
import os
import re
import subprocess
import sys
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import mail  # noqa: E402
import rules  # noqa: E402

HERE = Path(__file__).resolve().parent
STATE = Path(os.environ.get('INTAKE_STATE_DIR', Path.home() / '.legalaimcp-intake'))
NEVER_MAIL = ('legalaimcp.com',)  # our own curator and test rows
MAIL_DELAY_HOURS = float(os.environ.get('INTAKE_MAIL_DELAY_HOURS', '2'))
MAX_MAILS_PER_RUN = int(os.environ.get('INTAKE_MAX_MAILS', '10'))
UA = 'LegalAIMCP-review/1.0 (+https://legalaimcp.com/how-we-verify)'
REVIEW_SCHEMA = {
    'type': 'object', 'additionalProperties': False,
    'required': ['decision', 'reason_text'],
    'properties': {
        'decision': {'enum': ['approve', 'reject', 'hold']},
        'reason_code': {'enum': ['not_legal', 'not_a_product', 'waitlist_only', 'site_unreachable', 'claims_unsupported', 'model', None]},
        'reason_text': {'type': 'string'},
        'listing': {'type': ['object', 'null']},
        'sources': {'type': ['array', 'null'], 'items': {'type': 'object', 'properties': {'url': {'type': 'string'}, 'quote': {'type': 'string'}}}},
        'mcp_confirmed': {'type': ['boolean', 'null']},
        'operator': {'type': ['object', 'null']},
    },
}


def now():
    return dt.datetime.now(dt.timezone.utc)


# ---------------------------------------------------------------- database (Supabase REST, legalaimcp schema)

def db(method, path, body=None):
    url, key = os.environ.get('SUPABASE_URL') or os.environ.get('NEXT_PUBLIC_SUPABASE_URL'), os.environ.get('SUPABASE_SERVICE_ROLE_KEY')
    if not url or not key:
        raise RuntimeError('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are not set')
    req = urllib.request.Request(f'{url}/rest/v1/{path}', method=method, data=json.dumps(body).encode() if body is not None else None, headers={
        'apikey': key, 'Authorization': f'Bearer {key}', 'Accept-Profile': 'legalaimcp', 'Content-Profile': 'legalaimcp',
        'Content-Type': 'application/json', 'Prefer': 'return=representation'})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read() or b'null')


def load_submissions(path=None):
    rows = json.loads(Path(path).read_text()) if path else db('GET', 'submissions?select=id,listing_data,submitter_email,submitter_name,status,notes,created_at&created_at=gte.' + (now() - dt.timedelta(days=120)).date().isoformat() + '&order=created_at.asc')
    out = []
    for r in rows:
        ld, email = r.get('listing_data') or {}, (r.get('submitter_email') or '').strip().lower()
        out.append({**{k: ld.get(k) for k in ('name', 'tagline', 'description', 'category', 'external_url', 'mcp_repo_url', 'creator_url', 'pricing_model', 'pricing_details')},
                    'id': r['id'], 'status': r['status'], 'notes': r.get('notes'), 'created_at': r['created_at'], 'email': email,
                    'submitter_domain': email.split('@')[-1] if '@' in email else '', 'submitter_local': email.split('@')[0],
                    'submitter_local_kind': 'bot' if email.startswith('curate-bot@') else 'other'})
    return out


# ---------------------------------------------------------------- routine checks (no model)

PRICE = re.compile(r'([$€£]\s?\d[\d,]*(?:\.\d{2})?(?:\s?(?:/|per)\s?\w+)?|\bfree\b(?: plan| tier| trial)?|contact (?:us|sales) for (?:a )?(?:quote|pricing))', re.I)


def page_text(raw):
    raw = re.sub(r'(?is)<(script|style|noscript|svg)[^>]*>.*?</\1>', ' ', raw)
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'(?s)<[^>]+>', ' ', raw))).strip()


def fetch(url, limit=1_500_000):
    try:
        req = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept': 'text/html,*/*'})
        with urllib.request.urlopen(req, timeout=20) as r:
            raw = r.read(limit).decode(r.headers.get_content_charset() or 'utf-8', 'replace')
            return {'url': url, 'final_url': r.geturl(), 'status': r.status, 'text': page_text(raw), 'sha256': hashlib.sha256(raw.encode()).hexdigest()}
    except urllib.error.HTTPError as e:
        return {'url': url, 'final_url': url, 'status': e.code, 'text': '', 'error': f'HTTP {e.code}'}
    except Exception as e:  # DNS, TLS, timeout
        return {'url': url, 'final_url': url, 'status': 0, 'text': '', 'error': type(e).__name__}


def checks(row, fetcher=fetch):
    pages = []
    for url in dict.fromkeys(u for u in (row.get('external_url'), row.get('mcp_repo_url')) if u and u.startswith(('http://', 'https://'))):
        pages.append(fetcher(url))
    site = rules.host(row.get('external_url'))
    loaded = [p for p in pages if 200 <= p['status'] < 400 and len(p['text']) > 200]
    text = ' '.join(p['text'] for p in loaded)
    return {
        'pages': pages,
        'site_loads': bool(loaded),
        'redirected_off_site': any(rules.host(p['final_url']).split('.')[-2:] != site.split('.')[-2:] for p in loaded if p['url'] == row.get('external_url')),
        'email_matches_site': bool(site) and (row['submitter_domain'] == site or row['submitter_domain'].endswith('.' + '.'.join(site.split('.')[-2:]))),
        'legal_words_on_pages': len(rules.LEGAL.findall(text)),
        'mcp_words_on_pages': len(re.findall(r'\bmcp\b|model context protocol', text, re.I)),
        'waitlist_words': len(re.findall(r'wait ?list|join the list|coming soon|early access', text, re.I)),
        'price_snippets': list(dict.fromkeys(m.group(0).strip() for m in PRICE.finditer(text)))[:8],
    }


# ---------------------------------------------------------------- model reviews

def packet(row, chk):
    pages = [{'url': p['final_url'], 'status': p['status'], 'text': p['text'][:12000]} for p in chk['pages']]
    sub = {k: row.get(k) for k in ('name', 'tagline', 'description', 'category', 'external_url', 'mcp_repo_url', 'pricing_model', 'pricing_details')}
    facts = {k: v for k, v in chk.items() if k != 'pages'}
    return json.dumps({'submission': sub, 'checks': facts, 'pages': pages}, ensure_ascii=False)


def run_review(model, pkt, runner=subprocess.run):
    """One independent review with the claude CLI: no tools, no MCP servers, no saved session, structured output."""
    prompt = (HERE / 'review_prompt.md').read_text() + '\n<packet>\n' + pkt + '\n</packet>\n'
    cmd = ['claude', '-p', '--model', model, '--tools', '', '--strict-mcp-config', '--no-session-persistence',
           '--output-format', 'json', '--json-schema', json.dumps(REVIEW_SCHEMA)]
    res = runner(cmd, input=prompt, capture_output=True, text=True, timeout=600)
    if res.returncode != 0:
        raise RuntimeError(f'review with {model} failed: {res.stderr[:300]}')
    out = json.loads(res.stdout)
    verdict = out.get('structured_output') or json.loads(out.get('result') or '{}')
    verdict['model'], verdict['cost_usd'] = model, out.get('total_cost_usd')
    return verdict


def combine(first, second):
    """Approve or reject only when both reviews agree; anything else waits for a person."""
    if first['decision'] == second['decision'] and first['decision'] in ('approve', 'reject'):
        return first['decision']
    return 'hold'


# ---------------------------------------------------------------- one run

def decide(rows, review=run_review, fetcher=fetch, models=('opus', 'sonnet'), today=None):
    today = today or now().date().isoformat()
    decisions, earlier = [], []
    for row in rows:
        if row['status'] != 'pending':
            earlier.append(row)
            continue
        t = rules.triage(row, earlier)
        earlier.append(row)
        d = {'submission_id': row['id'], 'name': row.get('name'), 'email': row['email'], 'triage': t, 'decided_on': today}
        if t['route'] == 'reject_quiet':
            d.update(decision='reject', mail=None, notes=f'Not listed: {"adult content" if t["reason"] == "adult" else "bulk spam, no legal use"}. Auto-decided {today}; no email.')
        elif t['route'] == 'duplicate':
            first = next(e for e in earlier[:-1] if rules.site_key(e.get('external_url')) == rules.site_key(row.get('external_url')))
            prior = next((x for x in decisions if x['submission_id'] == first['id']), None)
            follows = first['status'] if first['status'] != 'pending' else {'reject': 'rejected', 'approve': 'approved'}.get(prior and prior['decision'])
            d.update(decision='duplicate', duplicate_of=first['id'], follows=follows, mail=None,
                     notes=f'Same site as submission {first["id"][:8]}; answered with that one. Auto-decided {today}.')
        else:
            chk = checks(row, fetcher)
            if not chk['site_loads']:
                d.update(decision='reject', reason_code='site_unreachable', checks={k: v for k, v in chk.items() if k != 'pages'})
            else:
                pkt = packet(row, chk)
                a, b = review(models[0], pkt), review(models[1], pkt)
                d.update(decision=combine(a, b), reviews=[a, b], checks={k: v for k, v in chk.items() if k != 'pages'},
                         reason_code=a.get('reason_code') or 'model', reason_text=a.get('reason_text'))
            if d['decision'] == 'reject':
                m = mail.rejection(row.get('name') or 'your submission', d.get('reason_code') or 'model', checked_on=today, reason_text=d.get('reason_text'))
                problems = mail.lint(m)
                if problems:  # a reason the lint refuses is never sent; a person looks instead
                    d.update(decision='hold', hold_why='rejection email failed lint: ' + '; '.join(problems))
                else:
                    d.update(mail=m, notes=f'Not listed: {m["body"].split(chr(10) * 2)[1]} Auto-decided {today}.')
            if t['route'] == 'review_internal' or any(row['submitter_domain'].endswith(x) for x in NEVER_MAIL):
                d['mail'] = None
        decisions.append(d)
    return decisions


def plan_for(decisions, today):
    admit = []
    for d in decisions:
        if d['decision'] != 'approve':
            continue
        a = d['reviews'][0]
        admit.append({'submission_ids': [d['submission_id']] + [x['submission_id'] for x in decisions if x.get('duplicate_of') == d['submission_id']],
                      'listing': a.get('listing'), 'identity_confirmed': True, 'capabilities_confirmed': True,
                      'mcp_confirmed': bool(a.get('mcp_confirmed')), 'sources': a.get('sources'), 'operator': a.get('operator')})
    reject = [{'submission_ids': [d['submission_id']], 'notes': d['notes']} for d in decisions if d['decision'] == 'reject']
    return {'reviewed_at': today, 'reviewer': 'LegalAIMCP intake autopilot: two independent model reviews (see decisions.jsonl)', 'admit': admit, 'reject': reject}


# ---------------------------------------------------------------- mail, with its own checks

def mail_log():
    p = STATE / 'mail-log.jsonl'
    return [json.loads(x) for x in p.read_text().splitlines() if x.strip()] if p.exists() else []


def held_ids():
    p = STATE / 'hold.txt'
    return {x.strip()[:36] for x in p.read_text().splitlines() if x.strip()} if p.exists() else set()


def listing_live(slug, name, fetcher=fetch):
    p = fetcher(f'{mail.SITE}/servers/{slug}')
    return p['status'] == 200 and (name or '').lower() in p['text'].lower()


def due_mail(queue, statuses, sent, holds, at, fetcher=fetch):
    """Which queued emails may go now. queue: decision records with a mail; statuses: submission id -> current status."""
    out, sent_ids = [], {s['submission_id'] for s in sent}
    today_addrs = {s['to'] for s in sent if s['at'][:10] == at.date().isoformat()}
    for d in queue:
        m, sid = d.get('mail'), d['submission_id']
        if not m or sid in sent_ids or sid in holds or d['email'] in today_addrs:
            continue
        if m['kind'] == 'rejection':
            wanted = 'rejected'
            if at - dt.datetime.fromisoformat(d['queued_at']) < dt.timedelta(hours=MAIL_DELAY_HOURS):
                continue
        else:
            wanted = 'approved'
            if not listing_live(m['link'].rsplit('/', 1)[-1], d.get('name'), fetcher):
                continue
        if statuses.get(sid) != wanted:  # a person changed it in the database: their call wins
            continue
        out.append(d)
        today_addrs.add(d['email'])
        if len(out) >= MAX_MAILS_PER_RUN:
            break
    return out


ADMITTED = re.compile(r'Admitted as /servers/([a-z0-9-]+) after primary-source review (\d{4}-\d{2}-\d{2})')


def approval_queue(rows, since):
    """Approval emails come from the database, not from this run: a submission marked approved with the admission note
    ("Admitted as /servers/<slug> after primary-source review <date>") gets one, once the page is live. Only reviews
    dated on or after `since` count, so turning mail on never writes to vendors approved long ago.
    One email per listing: the first submission for a slug carries it."""
    out, slugs = [], set()
    for r in rows:
        m = ADMITTED.search(r.get('notes') or '')
        email = (r.get('submitter_email') or '').strip().lower()
        if not m or m.group(2) < since or m.group(1) in slugs or not email or any(email.endswith(x) for x in NEVER_MAIL):
            continue
        slugs.add(m.group(1))
        name = (r.get('listing_data') or {}).get('name') or m.group(1)
        out.append({'submission_id': r['id'], 'email': email, 'name': name, 'notes': r.get('notes'), 'mail': mail.approval(name, m.group(1))})
    return out


def main():
    ap = argparse.ArgumentParser(description='LegalAIMCP intake autopilot')
    ap.add_argument('command', choices=['decide', 'record', 'mail'])
    ap.add_argument('--input', help='submissions JSON instead of the database (tests, dry runs)')
    ap.add_argument('--live', action='store_true', help='write to the database; without it nothing changes')
    a = ap.parse_args()
    STATE.mkdir(parents=True, exist_ok=True)
    today = now().date().isoformat()
    if a.command == 'decide':
        decisions = decide(load_submissions(a.input))
        run = STATE / 'runs' / now().strftime('%Y-%m-%dT%H%M%SZ')
        run.mkdir(parents=True)
        (run / 'decisions.jsonl').write_text(''.join(json.dumps(d, ensure_ascii=False) + '\n' for d in decisions))
        (run / 'plan.json').write_text(json.dumps(plan_for(decisions, today), indent=1, ensure_ascii=False))
        for d in decisions:
            print(f"{d['decision']:9} {d['submission_id'][:8]} {str(d.get('name'))[:40]:40} {d.get('reason_code') or d['triage']['reason']}")
        print(f'wrote {run}')
    elif a.command == 'record':
        run = sorted((STATE / 'runs').iterdir())[-1]
        queue = STATE / 'mail-queue.jsonl'
        for d in (json.loads(x) for x in (run / 'decisions.jsonl').read_text().splitlines()):
            if d['decision'] not in ('reject', 'duplicate'):
                continue
            # A duplicate takes the status its first submission ended with; an approval's copy waits for the admission run.
            status = 'rejected' if d['decision'] == 'reject' else (d.get('follows') if d.get('follows') == 'rejected' else None)
            if a.live and status:
                db('PATCH', f"submissions?id=eq.{d['submission_id']}&status=eq.pending", {'status': status, 'notes': d['notes']})
            if d.get('mail'):
                with queue.open('a') as f:
                    f.write(json.dumps({**d, 'queued_at': now().isoformat()}, ensure_ascii=False) + '\n')
            print(('recorded ' if a.live else 'would record ') + f"{d['decision']} {d['submission_id'][:8]}")
        # Claude Opus 5.5, 2026-12-16: the listing's vendor section is built from lib/catalog-reviews.json and
        # lib/catalog-realness.json, not the database, so an approval must land both records in a PR or its page goes
        # live with that section empty. The approval email waits for the live page, so it waits for that PR too.
        plan = str(run / 'plan.json')
        admits = json.loads((run / 'plan.json').read_text())['admit']
        if admits:
            print('approvals, in order (docs/ops/intake-autopilot.md):')
            print(f'  node scripts/admit-submissions.mjs {plan} --write-records')
            for a in admits:
                slug = (a.get('listing') or {}).get('slug')
                print(f'  node scripts/realness.mjs --slug {slug} --write' if slug else f"  STOP {a['submission_ids'][0][:8]}: the review gave no slug; fix plan.json first")
            print(f'  open a PR with lib/catalog-reviews.json and lib/catalog-realness.json, then node scripts/admit-submissions.mjs {plan} --sql OUT')
    else:
        qp = STATE / 'mail-queue.jsonl'
        queue = [json.loads(x) for x in qp.read_text().splitlines()] if qp.exists() else []
        approved = db('GET', 'submissions?select=id,listing_data,submitter_email,status,notes&status=eq.approved&notes=like.Admitted*')
        queue += approval_queue(approved, os.environ.get('INTAKE_MAIL_SINCE', today))
        ids = ','.join(d['submission_id'] for d in queue)
        statuses = {r['id']: r['status'] for r in db('GET', f'submissions?select=id,status&id=in.({ids})')} if ids else {}
        for d in due_mail(queue, statuses, mail_log(), held_ids(), now()):
            mid = mail.send(d['mail'], d['email'], dry_run=not a.live)
            if mid:
                with (STATE / 'mail-log.jsonl').open('a') as f:
                    f.write(json.dumps({'submission_id': d['submission_id'], 'to': d['email'], 'kind': d['mail']['kind'], 'message_id': mid, 'at': now().isoformat()}) + '\n')
                if a.live:
                    db('PATCH', f"submissions?id=eq.{d['submission_id']}", {'notes': (d.get('notes') or '') + f' Email sent {today}.'})
            print(('sent ' if mid else 'would send ') + f"{d['mail']['kind']} to {d['email']}: {d['mail']['subject']}")


if __name__ == '__main__':
    main()
