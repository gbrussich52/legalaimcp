// classification: PUBLIC
// Claude Opus 5.5, 2026-12-12: bots kept filing tools with no legal use (academic figure makers, trivia games, color
// quizzes) through /submit, from throwaway addresses like agentmail.to, and each one pinged the owner's Discord. The
// honeypot and the hourly limit did not stop them: these look like browser agents that fill the form like a person.
// This reads what was submitted and sorts it into three groups:
//   ok      -> saved as pending, as before
//   suspect -> saved as pending with a note saying why it may be spam, so a person still sees it
//   spam    -> saved as rejected with the reasons in notes (nothing is deleted, so a wrong call can be undone)
// The rule of thumb: a submission is only called spam when it shows no legal use at all and has at least one other
// bad sign (throwaway email, clearly off-topic product, no timing token), or when the form was filled faster than a
// person can or the timing token was forged. Anything with a legal word in it is at worst suspect.
import { getDomain } from 'tldts'

export type SpamVerdict = 'ok' | 'suspect' | 'spam'

export type SpamInput = {
  name: string
  tagline: string
  description: string
  category: string
  external_url: string
  mcp_repo_url?: string
  submitter_email: string
}

/** What the fill-time check found. 'unavailable' means no secret is set (local dev, tests): no signal either way. */
export type FillCheck =
  | { status: 'valid'; elapsedMs: number }
  | { status: 'missing' }
  | { status: 'invalid' }
  | { status: 'stale' }
  | { status: 'unavailable' }

export type SpamResult = { verdict: SpamVerdict; reasons: string[]; legalTerms: string[]; offTopicTerms: string[] }

/** Faster than this, a person cannot have read and filled three steps with a 50 character description. */
export const MIN_FILL_MS = 4000

// Throwaway and agent inbox providers. Matched on the registrable domain, so sub.agentmail.to counts too.
export const DISPOSABLE_EMAIL_DOMAINS = new Set([
  'agentmail.to', 'mailinator.com', 'guerrillamail.com', 'guerrillamail.net', 'guerrillamail.org', 'sharklasers.com',
  'grr.la', 'guerrillamailblock.com', '10minutemail.com', '10minutemail.net', 'temp-mail.org', 'temp-mail.io',
  'tempmail.com', 'tempmail.dev', 'tempmailo.com', 'yopmail.com', 'yopmail.net', 'trashmail.com', 'trashmail.de',
  'getnada.com', 'nada.email', 'maildrop.cc', 'dispostable.com', 'mail.tm', 'mailnesia.com', 'mohmal.com',
  'emailondeck.com', 'throwawaymail.com', 'fakeinbox.com', 'burnermail.io', 'spamgourmet.com', 'tmails.net',
  'mintemail.com', 'mailcatch.com', 'moakt.com', 'tempinbox.com', 'getairmail.com', 'inboxkitten.com',
  'emailfake.com', 'fakemail.net', 'mytemp.email', 'tempr.email', 'discard.email', '1secmail.com', '1secmail.org',
  'mail.gw', 'mailpoof.com', 'linshiyouxiang.net', 'tempail.com', 'byom.de', 'trash-mail.com', 'spambox.us',
])

// Letters that look like Latin ones. Folded before matching so "lаwyer" with a Cyrillic а still reads as lawyer,
// and so off-topic words cannot hide behind look-alike letters either.
const CONFUSABLES: Record<string, string> = {
  а: 'a', е: 'e', о: 'o', р: 'p', с: 'c', у: 'y', х: 'x', і: 'i', ј: 'j', ѕ: 's', к: 'k', м: 'm', н: 'h', т: 't',
  в: 'b', ԁ: 'd', ӏ: 'l', ɡ: 'g', ο: 'o', α: 'a', ε: 'e', ι: 'i', κ: 'k', ν: 'v', ρ: 'p', τ: 't', υ: 'u', χ: 'x',
  ı: 'i', ℓ: 'l',
}

/** Lowercase, fold width and look-alike letters, drop invisible characters, keep letters and digits as words. */
export function normalizeText(s: string): string {
  return (s ?? '')
    .normalize('NFKC')
    .replace(/[\p{Cf}\p{Cc}]/gu, '') // zero-width joiners, bidi marks, soft hyphens, control characters
    .toLowerCase()
    .replace(/./gu, (ch) => CONFUSABLES[ch] ?? ch)
    .normalize('NFD')
    .replace(/\p{M}/gu, '') // accents: jurídico -> juridico
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

type Term = { key: string; re: RegExp }
// Word-start and word-end that work for any script (JS \b only knows ASCII).
const term = (key: string, pattern: string, prefix = false): Term => ({
  key,
  re: new RegExp(`(?<![\\p{L}\\p{N}])(?:${pattern})${prefix ? '' : '(?![\\p{L}\\p{N}])'}`, 'u'),
})

// Each key counts once however often it appears, so repeating "legal legal legal" buys nothing.
export const LEGAL_TERMS: Term[] = [
  term('legal', 'legal|legally|legales|legale|legali'),
  term('law', 'law|laws'), // not "lawful": spam disclaimers say "lawful adult content"
  term('lawyer', 'lawyers?|attorneys?|counsel|counsels|solicitors?|barristers?|paralegals?|advocates?'),
  term('law firm', 'law ?firms?|legal ?teams?|in house counsel|general counsel'),
  // "firm" on its own: the owner approved a 'general' tool for professional service firms that named no other legal word.
  term('firm', 'firms?'),
  term('court', 'courts?|tribunals?|judges?|judicial|judiciary|docket|dockets|docketing|cause lists?'),
  term('litigation', 'litigat', true),
  term('case law', 'case ?law|precedents?|jurisprudence|rulings?|verdicts?'),
  term('statute', 'statut|legislat', true),
  term('regulation', 'regulat', true),
  term('compliance', 'compliance|compliant|gdpr|hipaa|ccpa|aml|kyc|sanctions screening|sox'),
  term('contract', 'contract', true),
  term('clause', 'clauses?|redlin\\w*|nda|ndas|indemnit\\w*'),
  term('discovery', 'e ?discovery|ediscovery|depositions?|subpoenas?|affidavits?|exhibits'),
  term('ip', 'patents?|trademarks?|copyrights?|intellectual property'),
  term('immigration', 'immigration'),
  term('notary', 'notar\\w*|probate|estate planning'),
  term('legal billing', 'billable|ledes|iolta|trust accounting|conflict checks?|matter management|practice management|legal matters?|client matters?'),
  term('jurisdiction', 'jurisdictions?'),
  term('dispute', 'disputes?|arbitration|mediation'),
  term('privacy', 'privacy polic\\w*|terms of service|data protection'),
  // Other languages seen in real submissions (German, Spanish, Italian, French, Portuguese).
  term('foreign legal', 'recht\\w*|jurist\\w*|juridi\\w*|giuridic\\w*|anwalt\\w*|rechtsanwalt\\w*|abogad\\w*|avvocat\\w*|avocat\\w*|advogad\\w*|gesetz\\w*|diritto|droit|derecho'),
  // A .law / .legal / .attorney site: recorded for the reviewer, never counted as legal use (cheap to buy). Keep it last.
  term('legal domain', 'tld (?:law|legal|attorney|lawyer|abogado)'),
]

// Clear signs of a product with no legal use. One of these with no legal sign is spam; with a legal sign, suspect.
export const OFF_TOPIC_TERMS: Term[] = [
  term('academic writing', 'academic|arxiv|latex|literature reviews?|research papers?|scientific figures?|figure maker|thesis writing|essay writ\\w*|homework'),
  term('classroom', 'classrooms?|lesson plans?|students? ai tutor|course creator'),
  term('trivia game', 'trivia|quiz|quizzes|puzzle game|browser game'),
  term('fashion', 'color palette|colour palette|seasonal colou?r|outfits?|fashion|makeup'),
  term('face swap', 'face ?swap\\w*|deepfakes?|ai girlfriend|nsfw|uncensored|sin censura|porn\\w*|adult content|dating'),
  term('media generator', '(?:video|image|music|song|avatar|anime) (?:generator|creator|maker)s?|text to video|text to image|image to video|ai (?:video|image|audio)s?|creative studio|lip sync|face ?swap\\w*|background removal|upscal\\w*'),
  term('gambling', 'casino|betting|gambling|sportsbook'),
  term('trading', 'forex|trading signals?|crypto signals?|memecoin'),
  term('seo spam', 'backlinks?|seo agency|guest posts?'),
  term('lifestyle', 'horoscopes?|astrology|recipes?|weight loss|tarot'),
]

function emailDomain(email: string): string {
  const at = email.lastIndexOf('@')
  const host = (at === -1 ? '' : email.slice(at + 1)).trim().toLowerCase().replace(/\.+$/, '')
  return getDomain(host) ?? host
}

export function isDisposableEmail(email: string): boolean {
  return DISPOSABLE_EMAIL_DOMAINS.has(emailDomain(email))
}

/** The site's own host, as words, plus a marker word for a legal top-level domain. */
function hostWords(url: string | undefined): string {
  if (!url) return ''
  try {
    const host = new URL(url).hostname.toLowerCase()
    const tld = host.split('.').pop() ?? ''
    return `${host.replace(/[.-]+/g, ' ')} tld ${tld}`
  } catch {
    return ''
  }
}

function found(terms: Term[], text: string): string[] {
  return terms.filter((t) => t.re.test(text)).map((t) => t.key)
}

export function classifySubmission(input: SpamInput, fill: FillCheck = { status: 'unavailable' }): SpamResult {
  const words = normalizeText([input.name, input.tagline, input.description].join(' \n '))
  const hosts = normalizeText([hostWords(input.external_url), hostWords(input.mcp_repo_url)].join(' \n '))
  // Legal use is read from what the sender wrote, never from their web address: a domain such as legal-thing.com or a
  // .legal site is cheap to buy (an attack test caught spam on glow.legal passing as legal). The legal TLD marker is
  // still recorded, but it never counts toward legal use. Off-topic signs are read from both.
  const legalTerms = [...found(LEGAL_TERMS, words), ...(LEGAL_TERMS.at(-1)!.re.test(hosts) ? ['legal domain'] : [])]
  const offTopicTerms = found(OFF_TOPIC_TERMS, `${words} \n ${hosts}`)
  const disposable = isDisposableEmail(input.submitter_email)
  const reasons: string[] = []
  const legal = legalTerms.filter((k) => k !== 'legal domain').length

  if (fill.status === 'valid' && fill.elapsedMs < MIN_FILL_MS) reasons.push(`form filled in ${Math.max(0, Math.round(fill.elapsedMs / 100) / 10)}s`)
  if (fill.status === 'invalid') reasons.push('form timing token was forged or altered')
  if (disposable) reasons.push(`throwaway email domain (${emailDomain(input.submitter_email)})`)
  if (offTopicTerms.length) reasons.push(`off-topic signs: ${offTopicTerms.join(', ')}`)
  if (legal === 0) reasons.push('no legal use named in the name, tagline or description')

  const hardBot = (fill.status === 'valid' && fill.elapsedMs < MIN_FILL_MS) || fill.status === 'invalid'
  // Category 'general' counts: every legal category is a specific one, and a bot picks the catch-all.
  const otherBad =
    disposable || offTopicTerms.length > 0 || input.category === 'general' || fill.status === 'missing' || fill.status === 'stale'

  let verdict: SpamVerdict
  // Claude Opus 5.5, 2026-12-23: was spam on any timing fault. A bad token can be our fault (key rotation, clock skew)
  // and spam is rejected with no alert, so a submission that names legal use fails open to 'suspect' for a person.
  if (hardBot) verdict = legal === 0 ? 'spam' : 'suspect'
  else if (legal === 0 && otherBad) verdict = 'spam'
  else if (legal === 0) verdict = 'suspect' // a specific legal category but no legal words: let a person look
  else if (offTopicTerms.length || disposable) verdict = 'suspect'
  else if (legal === 1 && (fill.status === 'missing' || fill.status === 'stale')) verdict = 'suspect'
  else verdict = 'ok'

  if (verdict !== 'ok' && (fill.status === 'missing' || fill.status === 'stale')) {
    reasons.push(fill.status === 'missing' ? 'sent without the form timing token' : 'form timing token older than a day')
  }
  return { verdict, reasons, legalTerms, offTopicTerms }
}

/** The text stored in submissions.notes. Our words only; nothing the submitter typed is copied in. */
export function spamNote(result: SpamResult, date: string = new Date().toISOString().slice(0, 10)): string | null {
  if (result.verdict === 'ok') return null
  const why = result.reasons.join('; ')
  return result.verdict === 'spam'
    ? `Auto-filtered as likely bot spam ${date}: ${why}. No Discord alert intended. Set back to pending if this is a real legal tool.`
    : `Possible spam (auto check ${date}): ${why}. Review before approving.`
}
