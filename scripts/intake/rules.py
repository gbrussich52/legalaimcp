# PUBLIC. Claude Opus 5.5, 2026-12-16: first stage of the intake autopilot. Cheap, offline checks on the
# submission's own fields. It only ever drops obvious spam (bulk or adult) with no email. Anything that might
# be a real product goes on to the model review, which reads the vendor's own pages; nothing here can reject
# a real vendor or approve anything. docs/ops/intake-autopilot.md explains the whole loop.
import re
from urllib.parse import urlparse

# Words that show a submission is at least about legal work, in the languages our listings use.
LEGAL = re.compile(
    r'\b(legal|law|laws|lawyer|lawyers|attorney|attorneys|court|courts|case ?law|contract|contracts|litigation|'
    r'counsel|paralegal|statute|statutes|legislation|regulatory|compliance|gdpr|immigration|trademark|patent|'
    r'patents|judgment|judgments|jurisdiction|notary|redline|redaction|e-?sign|wills?|trusts?|lease|leases|'
    r'docket|subpoena|deposition|discovery|firm|firms|intake|juridique|avocat|abogado|jur[ií]dic\w*|recht\w*|'
    r'anwalt|avvocat\w*|giurid\w*|legge)\b'
    r'|юрист|юридич|право|закон|суд|法律|律师|律師|裁判|判決|弁護士|法務',
    re.I,
)
ADULT = re.compile(r'porn|undress|nsfw|nude|xxx|hentai|sex(y|ual)?\b|onlyfans|deepnude', re.I)
# Product words that bulk directory spam uses and legal tools do not.
OFF_TOPIC = re.compile(
    r'image generat|video generat|music generat|ai music|\bsongs?\b|face ?swap|dance|rap\b|meme|anime|photo|'
    r'background remov|text to video|image to video|ai image|ai video|video editor|avatar|headshot|tattoo|'
    r'dating|casino|crypto|forex|\bfx\b|gateway|file viewer|converter|game',
    re.I,
)

# Mail hosts that hand out throwaway inboxes to bots.
BULK_MAIL = ('agentmail.to', 'euploading.com', 'agent.qq.com')
BULK_LOCAL = ('seo', 'seo1', 'seo2', 'marketing.bot')


def host(url):
    try:
        h = (urlparse(url or '').hostname or '').lower()
    except ValueError:
        return ''
    return h[4:] if h.startswith('www.') else h


CODE_HOSTS = ('github.com', 'gitlab.com', 'huggingface.co', 'bitbucket.org', 'codeberg.org')


def site_key(url):
    """The site a submission points at. On shared code hosts that is host/owner/repo, so two different GitHub
    projects are never taken for one site."""
    h = host(url)
    if h in CODE_HOSTS:
        parts = [x for x in urlparse(url or '').path.lower().split('/') if x][:2]
        return '/'.join([h] + parts)
    return h


def text_of(row):
    return ' '.join(str(row.get(k) or '') for k in ('name', 'tagline', 'description', 'external_url', 'mcp_repo_url'))


def triage(row, earlier=()):
    """Route one submission. row: name, tagline, description, category, external_url, mcp_repo_url,
    submitter_domain, submitter_local_kind ('bot' for our own GitHub curator, else 'role' or 'person').
    earlier: submissions that came before it, oldest first.
    Returns {'route', 'reason', 'signals'} where route is one of:
      reject_quiet   obvious spam; recorded, no email
      duplicate      same site as an earlier submission; answered together with that one
      review         a model reads the vendor's own pages and decides (approve, reject with a reason, or hold)
      review_internal  found by our own GitHub curator; reviewed the same way but never emailed
    """
    text = text_of(row)
    site = site_key(row.get('external_url'))
    dom = (row.get('submitter_domain') or '').lower()
    local = (row.get('submitter_local') or '').lower()
    legal = bool(LEGAL.search(text))
    signals = []
    if ADULT.search(text):
        return {'route': 'reject_quiet', 'reason': 'adult', 'signals': ['adult']}
    if row.get('submitter_local_kind') == 'bot':
        return {'route': 'review_internal', 'reason': 'curator', 'signals': []}
    if OFF_TOPIC.search(text):
        signals.append('off_topic_words')
    if any(dom == d or dom.endswith('.' + d) for d in BULK_MAIL):
        signals.append('bulk_mailbox')
    if local in BULK_LOCAL:
        signals.append('seo_sender')
    same_sender = [e for e in earlier if dom and (e.get('submitter_domain') or '').lower() == dom
                   and dom not in ('gmail.com', 'outlook.com', 'hotmail.com', 'yahoo.com', 'legalaimcp.com')]
    if any(site_key(e.get('external_url')) != site for e in same_sender):
        signals.append('sender_sent_other_products')
    name = re.sub(r'[^a-z0-9]', '', str(row.get('name') or '').lower())
    if name and any(re.sub(r'[^a-z0-9]', '', str(e.get('name') or '').lower()) == name and site_key(e.get('external_url')) != site for e in earlier):
        signals.append('same_name_other_site')
    if site and any(site_key(e.get('external_url')) == site for e in earlier):
        return {'route': 'duplicate', 'reason': 'same site as an earlier submission', 'signals': signals}
    if not legal and signals:
        return {'route': 'reject_quiet', 'reason': 'bulk_spam', 'signals': signals + ['no_legal_words']}
    return {'route': 'review', 'reason': 'legal words' if legal else 'no spam signal, needs a look at the site',
            'signals': signals + ([] if legal else ['no_legal_words'])}
