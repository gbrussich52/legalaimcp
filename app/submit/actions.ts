'use server'

import { headers } from 'next/headers'
import { supabase } from '@/lib/supabase'
import { pilotSourceKey } from '@/lib/pilot-store'
// Claude Sonnet 5.5, 2026-12-07: shared limit behind a flag (off by default); falls back to the memory limit.
import { checkSubmissionRate } from '@/lib/submit-rate-limit-shared'
// Claude Sonnet 5.5, 2026-12-05: hidden trap field. People never see it, so only a bot fills it.
import { HONEYPOT_FIELD } from '@/lib/submit-honeypot'
// Claude Opus 5.5, 2026-12-12: bot spam filter. Spam is kept as 'rejected' with the reasons in notes, never deleted.
import { classifySubmission, spamNote } from '@/lib/submit-spam'
import { checkFillToken, FILL_TOKEN_FIELD } from '@/lib/submit-fill-token'
import { getAdminClient } from '@/lib/supabase-admin'
import { z } from 'zod'

// Claude Opus 5.5, 2026-12-23: insert with the server-only service key when it is set, so the anon insert policy
// ("Public can submit", WITH CHECK true) can be narrowed to status = 'pending' without breaking the spam filter's
// 'rejected' rows. See supabase/proposed/20261223_submissions_anon_insert_pending_only.sql. Falls back to anon.
function submissionsClient() {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return null
  try {
    return getAdminClient()
  } catch {
    return null
  }
}

/**
 * z.string().url() accepts ANY parseable URL — including javascript: and
 * data: schemes. external_url / creator_url / mcp_repo_url end up in <a href>
 * on public pages, so restrict to http(s) at the validation boundary.
 */
const httpUrl = z
  .string()
  .url()
  // Zod v4 still runs refinements when .url() failed — guard the parse.
  .refine(
    (u) => {
      try {
        return /^https?:$/.test(new URL(u).protocol)
      } catch {
        return false
      }
    },
    { message: 'URL must use http or https' },
  )

/** Short display fields that end up in titles, JSON-LD and metadata: no markup. */
const noAngleBrackets = (max: number, min: number) =>
  z
    .string()
    .min(min)
    .max(max)
    .refine((s) => !/[<>]/.test(s), { message: 'Angle brackets are not allowed' })

const submissionSchema = z.object({
  name: noAngleBrackets(100, 2),
  tagline: noAngleBrackets(120, 10),
  category: z.enum([
    'document_processing',
    'case_management',
    'client_communication',
    'legal_research',
    'billing_time',
    'compliance',
    'general',
  ]),
  external_url: httpUrl,
  mcp_repo_url: httpUrl.optional().or(z.literal('')),
  mcp_install_command: z.string().optional(),
  pricing_model: z.enum(['free', 'freemium', 'paid', 'contact']),
  pricing_details: z.string().optional(),
  description: z.string().min(50).max(2000),
  creator_name: noAngleBrackets(100, 2),
  // Claude Sonnet 5.5, 2026-11-23: our own domain is refused so a visitor cannot pose as curate-bot@legalaimcp.com
  // (the intake watcher read that address as "our bot"). The bot inserts straight into the database, not here.
  submitter_email: z
    .string()
    .email()
    .refine((e) => !/@legalaimcp\.com$/i.test(e), { message: 'Use your own email address so we can reply.' }),
  creator_url: httpUrl.optional().or(z.literal('')),
})

export type SubmissionState = {
  success: boolean
  error: string | null
}

export async function submitListing(
  _prevState: SubmissionState,
  formData: FormData
): Promise<SubmissionState> {
  // Claude Sonnet 5.5, 2026-12-05: a filled trap field gets the normal success screen and no insert, so a bot learns nothing.
  if (String(formData.get(HONEYPOT_FIELD) ?? '').trim() !== '') {
    return { success: true, error: null }
  }

  // Claude Opus 5.5, 2026-12-12: read the timing token before the schema strips unknown fields.
  const fill = checkFillToken(formData.get(FILL_TOKEN_FIELD))
  const raw = Object.fromEntries(formData.entries())
  const parsed = submissionSchema.safeParse(raw)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message }
  }

  // Claude Sonnet 5.5, 2026-12-05: per-source hourly limit. pilotSourceKey returns null when the key or the
  // Vercel address header is missing (local dev, tests); then we skip the limit rather than block real people.
  let sourceKey: string | null = null
  try {
    sourceKey = pilotSourceKey(await headers())
  } catch {
    sourceKey = null
  }
  if (sourceKey && !(await checkSubmissionRate(sourceKey))) {
    return { success: false, error: 'Too many submissions from your connection. Please try again in an hour.' }
  }

  const { submitter_email, creator_name, ...listingData } = parsed.data

  if (!supabase) {
    return { success: false, error: 'Service unavailable. Please try again later.' }
  }

  // Claude Opus 5.5, 2026-12-12: spam is saved as 'rejected' so the owner's pending-queue alert stays quiet, and the
  // sender gets the same success screen as everyone else, so a bot learns nothing about what tripped it.
  // Suspect stays 'pending' with a note, so a person still reviews it.
  // Claude Opus 5.5, 2026-12-23: fail open. If the check throws, save as pending with a note rather than lose a real
  // submission behind a 48-hour reply promise.
  let check: ReturnType<typeof classifySubmission> | null = null
  let note: string | null
  try {
    check = classifySubmission({ ...listingData, submitter_email }, fill)
    note = spamNote(check)
  } catch {
    note = `Spam check failed ${new Date().toISOString().slice(0, 10)}; saved as pending. Review by hand.`
  }
  const db = submissionsClient() ?? supabase
  const { error } = await db.from('submissions').insert({
    listing_data: listingData,
    submitter_email,
    submitter_name: creator_name,
    ...(check?.verdict === 'spam' ? { status: 'rejected' as const } : {}),
    ...(note ? { notes: note } : {}),
  })

  if (error) {
    return { success: false, error: 'Something went wrong. Please try again.' }
  }

  return { success: true, error: null }
}
