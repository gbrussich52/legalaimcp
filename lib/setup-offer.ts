// classification: PUBLIC
// The one place for the law firm setup price and the published prices of other firms. Change a number here and the page follows.
// Other prices were read on each firm's own page on the date shown. Recheck them before you move the date.
export const SETUP_PATH = '/claude-setup-for-law-firms'
export const SETUP_PRICE = 3900
export const CARE_PRICE = 495
export const half = (n: number) => n / 2
export const usd = (n: number) => `$${n.toLocaleString('en-US')}`

export interface OtherPrice { name: string; setup: string; size: string; time: string; monthly: string; url: string; read: string }
export const OTHER_PRICES: OtherPrice[] = [
  { name: 'Imhauser Technologies', setup: '$3,900', size: '2 to 10 people', time: 'About three weeks', monthly: '$395, optional', url: 'https://www.imhauser.com/claude-law-firms.html', read: '2027-01-01' },
  { name: 'Justin McKelvey', setup: 'From $4,500', size: 'By scope', time: 'About two weeks', monthly: 'None on the law firm page', url: 'https://justinmckelvey.com/ai-consulting/law-firms', read: '2027-01-01' },
  { name: 'Strategized.ai', setup: '$9,500 or $13,000', size: '3 to 5, or 6 to 10 people', time: 'Three to four weeks', monthly: '$1,500, optional', url: 'https://strategized.ai/pricing/', read: '2027-01-01' },
  { name: 'Wellforce', setup: 'From $3,500', size: '5 to 25 people', time: 'About two weeks', monthly: 'Offered, no price shown', url: 'https://www.wellforceit.com/ai/legal', read: '2027-01-01' },
  { name: 'WorkAhead', setup: 'From $1,995', size: 'By scope, not only law firms', time: 'Not stated', monthly: 'None for the setup', url: 'https://www.workahead.io/pricing/', read: '2027-01-01' },
]

export const INCLUDED = [
  ['Your tools, checked first', 'We read what your practice, document and research software can already do with Claude, and tell you in writing what will work and what will not.'],
  ['Claude set up for the firm', 'Accounts, sharing and admin settings, and up to two of your existing tools connected where the vendor supports it. We start read-only wherever the tool allows it.'],
  ['Three jobs your staff can do on day one', 'You pick three, such as sorting new inquiries, asking for missing documents or drafting a billing note. Each has written steps and a person who checks the work.'],
  ['A test you agree to before we start', 'Ten made-up or redacted examples, with the right answer written down first. Your staff runs them.'],
  ['Training and a short written AI policy draft', 'One session for lawyers, one for staff, and a policy draft for your own lawyers to review.'],
] as const

export const SETUP_FAQS: { q: string; a: string }[] = [
  { q: 'How much does it cost to set up Claude for a law firm?', a: `We charge ${usd(SETUP_PRICE)} for a firm of 2 to 10 people, fixed in writing before we start. Other firms publish prices from $1,995 to $13,000 for small firms, and the table on this page links to each one.` },
  { q: 'What if it does not work?', a: `You pay ${usd(half(SETUP_PRICE))} to start and ${usd(half(SETUP_PRICE))} only after the test you agreed to passes with your own staff. If it does not pass, you do not owe the second half.` },
  { q: 'What is not included?', a: 'Claude seats and your legal software are billed by those companies. Custom connectors, moving old files and firms over 10 people are quoted separately.' },
  { q: 'Is client information used to set this up?', a: 'No. We set up and test with made-up or redacted examples. Your firm decides what Claude may see later, under its own policy and its agreement with Anthropic.' },
  { q: 'What does the monthly plan do?', a: `For ${usd(CARE_PRICE)} a month, we check that your connections still work, tell you when a vendor changes something that affects you, and spend up to three hours on fixes and staff questions. It is month to month.` },
]
