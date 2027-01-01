import { ALL_STATUSES } from '../data/constants'
import type { Company, JobOffer, JobStatus } from '../types'
import { effectiveAvailability } from './availability'
import { normalizeText } from './text'
import { matchTexts } from './textSearch'
import { today } from './dates'
import { hostOf } from './url'
import { isTodo, urgencyKey } from './week'

export type SortKey = 'next' | 'company' | 'title' | 'location' | 'contractType' | 'discoveredAt' | 'publishedAt' | 'score' | 'status' | 'lastActionAt' | 'followUp'
export type SortDir = 'asc' | 'desc'

/** Raccourcis de la page Offres : à traiter aujourd'hui, en entretien, à analyser. */
export type JobFocus = '' | 'todo' | 'interview' | 'analyze'

export interface JobFilters {
  focus: JobFocus
  query: string
  status: JobStatus | ''
  contractType: string
  companyId: string
  minScore: number
  followUpDue: boolean
  /** Masque les annonces vérifiées comme expirées ou douteuses. */
  hideExpired: boolean
}

export const NO_FILTERS: JobFilters = { focus: '', query: '', status: '', contractType: '', companyId: '', minScore: 0, followUpDue: false, hideExpired: false }

export function hasActiveFilters(f: JobFilters): boolean {
  return JSON.stringify(f) !== JSON.stringify(NO_FILTERS)
}

export function inFocus(job: JobOffer, focus: JobFocus): boolean {
  if (focus === 'todo') return isTodo(job)
  if (focus === 'interview') return job.status === 'interview' || job.status === 'second_interview'
  if (focus === 'analyze') return job.status === 'to_analyze'
  return true
}

export function filterJobs(jobs: JobOffer[], companies: Company[], f: JobFilters): JobOffer[] {
  const names = new Map(companies.map((c) => [c.id, c.name]))
  const now = today()
  const matches = matchTexts(f.query, jobs.map((j) =>
    [
      names.get(j.companyId ?? '') ?? '', j.title, j.location, j.contractType, j.notes, j.description, j.salary,
      j.startDate, j.duration, j.rhythm, j.studyLevel, j.source, hostOf(j.url),
      ...j.skills, ...j.requirements, ...j.matchReasons,
    ].join(' '),
  ))
  return jobs.filter((j, i) => {
    if (!inFocus(j, f.focus)) return false
    if (f.status && j.status !== f.status) return false
    if (f.contractType && j.contractType !== f.contractType) return false
    if (f.companyId && j.companyId !== f.companyId) return false
    if (f.minScore && (j.compatibilityScore ?? -1) < f.minScore) return false
    if (f.followUpDue && !(j.application.followUpDate && j.application.followUpDate <= now)) return false
    if (f.hideExpired && ['expired', 'doubtful'].includes(effectiveAvailability(j))) return false
    return matches[i] ?? false
  })
}

export function sortJobs(jobs: JobOffer[], companies: Company[], key: SortKey, dir: SortDir): JobOffer[] {
  const names = new Map(companies.map((c) => [c.id, c.name]))
  const value = (j: JobOffer): string | number => {
    switch (key) {
      case 'next': return urgencyKey(j)
      case 'company': return normalizeText(names.get(j.companyId ?? '') ?? '')
      case 'title': return normalizeText(j.title)
      case 'location': return normalizeText(j.location)
      case 'contractType': return normalizeText(j.contractType)
      case 'discoveredAt': return j.discoveredAt
      case 'publishedAt': return j.publishedAt ?? ''
      case 'score': return j.compatibilityScore ?? -1
      case 'status': return ALL_STATUSES.indexOf(j.status)
      case 'lastActionAt': return j.lastActionAt
      case 'followUp': return j.application.followUpDate ?? '9999'
    }
  }
  const sign = dir === 'asc' ? 1 : -1
  return [...jobs].sort((a, b) => {
    const va = value(a)
    const vb = value(b)
    return (va < vb ? -1 : va > vb ? 1 : 0) * sign
  })
}
