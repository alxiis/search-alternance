import { SENT_STATUSES } from '../data/constants'
import type { Company, JobOffer } from '../types'
import { effectiveAvailability } from './availability'

/**
 * « Déjà traitée » : la démarche est engagée ou close (entreprise contactée, candidature prête ou envoyée), et aucune
 * de ses offres n'attend encore une candidature. Dans le doute, l'entreprise reste à traiter.
 */
export function isHandled(company: Company, jobs: JobOffer[]): boolean {
  const own = jobs.filter((j) => j.companyId === company.id)
  const waiting = own.some((j) => (j.status === 'to_analyze' || j.status === 'to_apply') && effectiveAvailability(j) !== 'expired')
  if (waiting) return false
  const contacted = company.prospectStatus !== 'none' && company.prospectStatus !== 'to_contact'
  return contacted || own.some((j) => j.status === 'prepared' || SENT_STATUSES.includes(j.status))
}
