# PUBLIC. Claude Opus 5.5, 2026-12-16: the two intake emails, a lint that every email must pass before it can be
# sent, and the sender. Wording follows the emails Giani sent by hand in December 2026: plain, short, no dashes,
# signed by him. Sending is off unless INTAKE_SEND=on; see docs/ops/intake-autopilot.md.
import os
import re
import smtplib
import ssl
from email.message import EmailMessage
from email.utils import formataddr, make_msgid

SITE = 'https://legalaimcp.com'
FROM_NAME = 'Giani Brussich'
FROM_ADDR = 'hello@legalaimcp.com'
SIGNATURE = 'Thank you,\nGiani Brussich\nLegalAIMCP'

# Fixed reasons for rejections the rules or the review can name. A review may also write its own reason
# (code 'model'); lint() holds that sentence to the same rules as these.
REASONS = {
    'not_legal': ('The directory covers tools for legal work, and I could not find a page on your site that says '
                  '{name} is for lawyers, law firms or legal teams.',
                  'If you publish one, send me the link and I will look again.'),
    'site_unreachable': ('Your site did not load when I checked it on {checked_on}.',
                         'Once it is back up, submit it again and I will take another look.'),
    'claims_unsupported': ('I could not find pages on your own site that back up what the submission says it does.',
                           'If you add them, send me the links and I will look again.'),
    'waitlist_only': ('Every plan is waitlist only right now, so there is nothing a lawyer can start using today.',
                      'When it opens, send it again and I will look.'),
    'not_a_product': ('It is a list or a ranking of other tools, not a tool or an MCP server itself.',
                      'If you build one, send it and I will look.'),
    'model': ('{reason_text}', 'If I have this wrong, reply with the page that shows it and I will look again.'),
}


def clean_name(name):
    """A vendor's name as it reads in an email: the part before any dash, since our emails carry none."""
    return re.split(r'\s*[\u2010-\u2015\u2212]\s*|\s+-{1,2}\s+', str(name or '').strip())[0].strip() or 'your submission'


def approval(name, slug):
    name = clean_name(name)
    url = f'{SITE}/servers/{slug}'
    body = (f'Hello,\n\n{name} is now listed on LegalAIMCP:\n{url}\n\n'
            'I wrote the listing from what your own pages say today, with exact quotes. If anything is wrong, '
            'reply with the page that shows it and I will fix it.\n\n' + SIGNATURE + '\n')
    return {'kind': 'approval', 'subject': f'{name} is listed on LegalAIMCP', 'body': body, 'link': url}


def rejection(name, code, checked_on=None, reason_text=None):
    if code not in REASONS:
        raise ValueError(f'unknown reason code {code}')
    why, nxt = REASONS[code]
    name = clean_name(name)
    why = why.format(name=name, checked_on=checked_on or '', reason_text=(reason_text or '').strip())
    body = f'Hello,\n\nI am not listing {name}. {why} {nxt}\n\n' + SIGNATURE + '\n'
    return {'kind': 'rejection', 'subject': f'Your LegalAIMCP submission: {name}', 'body': body, 'link': None}


DASHES = re.compile('[‐-―−]| - | -- ')
URL = re.compile(r'https?://\S+')
SET_PIECES = re.compile(r'hope this (email|message) finds you|at your earliest convenience|just wanted to|happy to help|'
                        r'please do not hesitate|we regret to inform|unfortunately', re.I)


def lint(mail):
    """Problems that stop an email from going out. An empty list means it may be sent."""
    p = []
    body, subject = mail.get('body') or '', mail.get('subject') or ''
    if DASHES.search(body) or DASHES.search(subject):
        p.append('has a dash')
    if SET_PIECES.search(body):
        p.append('has a stock phrase')
    words = len(body.split())
    if words > 110:
        p.append(f'too long ({words} words)')
    if not body.startswith('Hello,\n\n') or not body.rstrip().endswith(SIGNATURE):
        p.append('greeting or signature changed')
    if '{' in body or '}' in body or any('  ' in line or line != line.strip() for line in body.split('\n')):
        p.append('unfilled template')
    links = URL.findall(body)
    if mail.get('kind') == 'approval':
        if links != [mail.get('link')] or not str(mail.get('link', '')).startswith(f'{SITE}/servers/'):
            p.append('approval must carry exactly its listing link')
    elif links:
        p.append('a rejection carries no links')
    if mail.get('kind') == 'rejection':
        first = body.split('\n\n')[1] if '\n\n' in body else ''
        if len(re.findall(r'[.!?](\s|$)', first)) > 4:
            p.append('reason runs past three sentences')
    return p


def send(mail, to, dry_run=True):
    """Send one linted email from hello@legalaimcp.com. Returns the Message-ID, or None on a dry run.
    Uses Gmail SMTP with the hello@ send-as alias: INTAKE_SMTP_USER (the Gmail account) and
    INTAKE_SMTP_PASSWORD (an app password). Nothing else is needed on the domain."""
    problems = lint(mail)
    if problems:
        raise ValueError('email failed lint: ' + '; '.join(problems))
    if not re.fullmatch(r'[^@\s<>,;]+@[^@\s<>,;]+\.[a-z]{2,}', to or '', re.I):
        raise ValueError('bad recipient address')
    msg = EmailMessage()
    msg['From'] = formataddr((FROM_NAME, FROM_ADDR))
    msg['To'] = to
    msg['Reply-To'] = FROM_ADDR
    msg['Subject'] = mail['subject']
    msg['Message-ID'] = make_msgid(domain='legalaimcp.com')
    msg.set_content(mail['body'])
    if dry_run or os.environ.get('INTAKE_SEND') != 'on':
        return None
    user, password = os.environ.get('INTAKE_SMTP_USER'), os.environ.get('INTAKE_SMTP_PASSWORD')
    if not user or not password:
        raise RuntimeError('INTAKE_SMTP_USER and INTAKE_SMTP_PASSWORD are not set')
    with smtplib.SMTP_SSL('smtp.gmail.com', 465, context=ssl.create_default_context(), timeout=30) as s:
        s.login(user, password)
        s.send_message(msg)
    return msg['Message-ID']
