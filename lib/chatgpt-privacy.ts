/**
 * Privacy policy for the LegalAIMCP workflow desk in ChatGPT (plugin.json privacyPolicyURL,
 * served at /chatgpt/privacy by app/chatgpt/privacy/route.ts).
 *
 * Claude Opus 5.5, 2026-12-04: rewritten after OpenAI's Nov 4 review rejected the app because the short Oct 23 page
 * did not clearly disclose all data uses. Every statement mirrors code read on 2026-12-04:
 * tool schemas in app/api/mcp/route.ts and lib/chatgpt-shortlist.ts, the widget in chatgpt-widget/widget.ts, the
 * web preview in app/chatgpt/route.ts and app/api/chatgpt/route.ts, the five minute catalog cache in lib/supabase.ts,
 * and mcp-handler 1.1.0 (no console logging unless verboseLogs is set; this repo does not set it).
 * Provider log retention comes from provider documentation read on 2026-12-04: Supabase pricing (Pro plan: 7 day API
 * and database log retention; the organization is on Pro) and Vercel's Runtime Logs page (retention by plan).
 *
 * If a tool, an input, an output or a provider changes, update this file and EFFECTIVE_DATE in the same change.
 * lib/chatgpt-privacy.test.ts lists the tools the live MCP handler registers and fails when this page and the
 * handler disagree.
 */

export const EFFECTIVE_DATE = 'December 4, 2026'
export const CONTACT_EMAIL = 'hello@legalaimcp.com'

export type PolicyTool = {
  /** Registered tool name, exactly as tools/list returns it. */
  name: string
  /** Input field names, exactly as the tool's input schema names them. */
  fields: string[]
  receives: string
  returns: string
}

const LISTING_FIELDS =
  'the listing name and slug, a one line summary, practice area, pricing type and pricing notes, website, source repository and install command when there is one, the publisher name, the listing page link, source review and link check dates, any reviewed setup notes on requirements and permissions, and a short summary of the checks we ran'

/** One entry per tool the /api/mcp handler registers. The test compares this list with tools/list. */
export const POLICY_TOOLS: PolicyTool[] = [
  {
    name: 'build_legal_ai_shortlist',
    fields: ['workflow', 'firm_size', 'free_only', 'limit'],
    receives:
      'a workflow (contracts, documents, intake, billing, research or compliance), a firm size (solo, small, mid or large), a free only setting (true or false) and a result limit from 1 to 5. These are fixed choices. The tool rejects any other field. This is the tool the app panel in ChatGPT uses.',
    returns:
      'up to 5 listings for that workflow, each with its name, summary, pricing type and note, listing page link, source link, review and link check dates, connection type, requirements, permissions, the reasons it was picked and a check summary. It also returns the time the catalog was read, the catalog size, three trial steps, a scope note and a note on how results were ranked.',
  },
  {
    name: 'search_legal_ai_tools',
    fields: ['query', 'category', 'pricing', 'limit'],
    receives:
      'optional search words of up to 100 characters, an optional practice area, an optional pricing type (free, freemium, paid or contact) and a result limit from 1 to 25. The search words are the only free text any tool accepts.',
    returns: `up to 25 matching listings. For each: ${LISTING_FIELDS}.`,
  },
  {
    name: 'get_legal_ai_tool',
    fields: ['slug'],
    receives:
      'one listing slug of up to 100 characters, made of lowercase letters, numbers and hyphens, such as harvey-ai.',
    returns: `one listing, or a note that no published listing has that slug. The listing has ${LISTING_FIELDS}, plus the full description and the checks we ran with how to repeat each one.`,
  },
  {
    name: 'list_legal_ai_categories',
    fields: [],
    receives: 'nothing.',
    returns: 'each practice area with its name and how many published listings it has, and the total number of published listings.',
  },
  {
    name: 'recommend_legal_ai_tools',
    fields: ['practice_area', 'firm_size', 'limit'],
    receives:
      'a practice area, a firm size (solo, small, mid or large) and a result limit from 1 to 5. These are fixed choices.',
    returns: `up to 5 ranked listings. For each: ${LISTING_FIELDS}, plus a fit score, the factors behind the score and a pricing note.`,
  },
]

const esc = (v: string) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const mail = `<a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a>`

const toolItems = (key: 'receives' | 'returns') =>
  POLICY_TOOLS.map((t) => `<li><strong>${t.name}</strong> ${key} ${esc(t[key])}</li>`).join('')

export const PRIVACY_HTML = `<p>Effective ${EFFECTIVE_DATE}.</p>

<h2>Who runs this app</h2>
<p>This policy covers the LegalAIMCP workflow desk. That is the LegalAIMCP app in ChatGPT, its tool server at legalaimcp.com/api/mcp, and the free web preview at legalaimcp.com/chatgpt. LegalAIMCP is run by Giani Brussich. You can reach us at ${mail}. The rest of legalaimcp.com is covered by our <a href="/privacy">website privacy policy</a>.</p>
<p>The app is a free, read only directory of legal software. It has no accounts and no login. It takes no document uploads, payments, contact forms or legal matter intake.</p>

<h2>Data each tool receives</h2>
<p>Each tool receives only the inputs listed here. The app ignores or rejects any other field.</p>
<ul>${toolItems('receives')}</ul>
<p>The search words are meant for software terms, such as "contract review". Do not put names, client details, matter facts or other personal information in them. Every other input is a fixed choice from a short list.</p>
<p>When ChatGPT calls a tool, the request comes from OpenAI's servers, not from your device. ChatGPT may attach its own details to a call, such as your language or a rough location. Our code does not read, use or keep them. We do not receive your ChatGPT conversation or your OpenAI account details.</p>
<p>The app panel shown in ChatGPT sends the same choices to build_legal_ai_shortlist through ChatGPT. It loads nothing from other sites. It opens a link only when you click it.</p>
<p>The web preview at legalaimcp.com/chatgpt runs in your own browser. It sends your workflow, firm size, free only setting and a limit of 3 to legalaimcp.com/api/chatgpt as part of the web address. Our hosting provider sees your IP address, browser type and that address.</p>
<p>The app server also gives ChatGPT the app panel itself (ui://legalaimcp/workflow-desk-v1.html). That request carries no input from you.</p>

<h2>Data the app returns</h2>
<p>Every tool returns published catalog records only. No result contains information about you.</p>
<ul>${toolItems('returns')}</ul>

<h2>How we use it</h2>
<p>We use your choices and search words only to find, rank and return matching catalog records. We use network data, such as IP address and time, only to deliver the response, keep the service running and block abuse, such as oversized or malformed requests.</p>
<p>We do not use any of this data for advertising. We do not build profiles. We do not sell it. We do not use it to train AI models. The app sets no cookies and has no tracking pixels or analytics.</p>

<h2>Who receives it</h2>
<ul>
<li><strong>Vercel</strong> hosts the app and handles every request. Vercel sees the network data of each request. For the web preview, your choices are part of the web address, so they appear in Vercel's request logs. For tool calls from ChatGPT, the inputs travel in the body of the request, and our code does not write them to any log. Vercel also runs our five minute data cache, described below.</li>
<li><strong>Supabase</strong> hosts the catalog database. For search_legal_ai_tools, the search words (up to four words of three or more letters, in lowercase), practice area, pricing type and limit are sent to Supabase as part of the catalog query. For get_legal_ai_tool, the slug is sent. These queries can appear in Supabase's API logs. build_legal_ai_shortlist, recommend_legal_ai_tools and list_legal_ai_categories read the published catalog without sending your choices to Supabase.</li>
<li><strong>OpenAI</strong> runs ChatGPT. It sends your tool calls to us and shows our results in your conversation. OpenAI handles your conversation under your OpenAI settings and <a href="https://openai.com/policies/privacy-policy/">OpenAI's privacy policy</a>.</li>
</ul>
<p>We share this data with no one else. Links to software publishers open only when you choose them, and those sites have their own privacy practices.</p>

<h2>How long we keep it</h2>
<ul>
<li><strong>Tool inputs:</strong> our code does not save them to a database or write them to logs. We keep no user profiles or search history.</li>
<li><strong>Cached catalog reads:</strong> Vercel may keep a copy of a catalog query and its result and reuse it for up to 5 minutes before it is refreshed. For search_legal_ai_tools and get_legal_ai_tool the cached query includes your search words or the slug. Vercel decides when old cache entries are removed.</li>
<li><strong>Vercel request logs:</strong> Vercel's retention applies. Vercel's documentation sets runtime log retention by plan, from 1 hour to 3 days, or 30 days with its paid Observability Plus add on. The logs are then deleted by Vercel.</li>
<li><strong>Supabase logs:</strong> Supabase's retention applies. On our Supabase plan (Pro), API and database logs are kept for 7 days and then deleted by Supabase.</li>
<li><strong>Email to us:</strong> if you write to us, we keep your message in our inbox so we can answer it and keep a record of your request. We delete it if you ask.</li>
</ul>
<p>Vercel and Supabase may keep their own security and billing records about our account under their own policies: the <a href="https://vercel.com/legal/privacy-notice">Vercel privacy notice</a> and the <a href="https://supabase.com/privacy">Supabase privacy policy</a>.</p>

<h2>Your choices and controls</h2>
<ul>
<li>You decide whether to use the app. You can disconnect it at any time in your ChatGPT settings.</li>
<li>You never have to type free text. build_legal_ai_shortlist and recommend_legal_ai_tools take fixed choices only, and search words are optional.</li>
<li>The app has no accounts, so there is no profile to view, export or delete. We hold no copy of your tool inputs to delete.</li>
<li>We cannot remove single entries from Vercel or Supabase logs. They expire on the schedule above. To ask about any record from your use, email ${mail} with the approximate date and time. We will reply within 30 days. Do not include confidential case information.</li>
<li>For your ChatGPT conversations, use OpenAI's data controls.</li>
</ul>

<h2>Children</h2>
<p>The app is made for legal professionals. It is not directed to children under 13, and we do not knowingly collect personal information from them. If you think a child has sent us personal information, email ${mail} and we will delete what we hold.</p>

<h2>Other LegalAIMCP tools</h2>
<p>The document check page on legalaimcp.com offers a browser tool called check_document_metadata. It is not part of this app. It runs only in your browser and sends nothing to our servers. Our <a href="/privacy">website privacy policy</a> covers it.</p>

<h2>Changes</h2>
<p>If the app's tools or data use change, we will update this page and its effective date before the change goes live.</p>`
