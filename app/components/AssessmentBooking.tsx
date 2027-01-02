import { NYCLAW_CALENDLY } from '@/lib/constants'

export function AssessmentBooking({ campaign = 'workflow_assessment', label = 'Discuss my workflow' }: { campaign?: string; label?: string }) {
  const href = `${NYCLAW_CALENDLY}?utm_source=legalaimcp&utm_medium=referral&utm_campaign=${campaign}`
  return <a href={href} target="_blank" rel="noopener noreferrer" className="btn-primary inline-block">{label}</a>
}
