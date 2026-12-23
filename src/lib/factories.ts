import { ALL_PROSPECT_STATUSES, ALL_STATUSES, CHANNEL_LABELS, DEFAULT_CLAUDE_URL, REMOTE_LABELS } from '../data/constants'
import type {
  Application, AppSettings, ClaudeAnalysis, Company, Contact, ContactChannel, ContactEvent, CoverLetters, JobOffer, Place, Profile, RemoteMode,
  SearchCriteria, TailoredCv,
} from '../types'
import { nowIso, today } from '../utils/dates'
import { uid } from '../utils/id'

export function emptyProfile(): Profile {
  return {
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    education: '',
    studyLevel: '',
    city: '',
    mobilityRadiusKm: 30,
    school: '',
    mainSearch: '',
    contractType: 'Alternance',
    availability: '',
    skills: [],
    technologies: [],
    experienceYears: 0,
    experienceMonths: 0,
    experiences: '',
    projects: '',
    qualities: [],
    interests: [],
    linkedin: '',
    github: '',
    portfolio: '',
    extraInfo: '',
    cvText: '',
    letterText: '',
    updatedAt: nowIso(),
  }
}

export function emptySettings(): AppSettings {
  return { claudeUrl: DEFAULT_CLAUDE_URL, activeCriteriaId: null, followUpDays: 7, place: null }
}

export function emptyCriteria(name = 'Nouvelle recherche'): SearchCriteria {
  return {
    id: uid(),
    name,
    jobTitle: '',
    otherTitles: [],
    keywords: [],
    city: '',
    radiusKm: 30,
    regions: [],
    remote: 'any',
    contractType: 'Alternance',
    studyLevel: '',
    availabilityDate: '',
    requiredTech: [],
    preferredTech: [],
    rhythm: '',
    contractDuration: '',
    sectors: [],
    excludedKeywords: [],
    maxAgeDays: 30,
    updatedAt: nowIso(),
  }
}

export function emptyCompany(name: string): Company {
  const now = nowIso()
  return {
    id: uid(),
    name,
    sector: '',
    location: '',
    website: '',
    careersUrl: '',
    description: '',
    compatibilityReasons: [],
    sources: [],
    usefulUrls: [],
    notes: '',
    siren: '',
    size: '',
    contacts: [],
    prospectStatus: 'none',
    contactedAt: null,
    followUpDate: null,
    lastSearchAt: null,
    createdAt: now,
    updatedAt: now,
  }
}

export function emptyContact(name = ''): Contact {
  return { id: uid(), name, role: '', email: '', phone: '', linkedin: '', source: '', notes: '', history: [], createdAt: nowIso() }
}

export function emptyCv(): TailoredCv {
  return {
    headline: '',
    summary: '',
    skills: [],
    experiences: [],
    projects: [],
    education: [],
    certifications: [],
    languages: [],
    interests: [],
    keywords: [],
    changes: [],
    toConfirm: [],
    revision: 1,
    generatedAt: nowIso(),
  }
}

export function emptyApplication(): Application {
  return {
    appliedAt: null,
    followUpDate: null,
    interviewDate: null,
    lastContactAt: null,
    nextAction: '',
    response: '',
    contact: { name: '', email: '', phone: '', linkedin: '' },
  }
}

export function emptyAnalysis(): ClaudeAnalysis {
  return {
    compatibilityScore: null,
    scoreExplanation: '',
    matchingSkills: [],
    missingSkills: [],
    strengths: [],
    weaknesses: [],
    keyPoints: [],
    applicationArguments: [],
    companyInsights: { activities: '', products: '', recentProjects: '', careersUrl: '' },
    recommendation: '',
    sources: [],
    analyzedAt: nowIso(),
  }
}

export function emptyJob(url = ''): JobOffer {
  const now = nowIso()
  return {
    id: uid(),
    companyId: null,
    title: '',
    url,
    location: '',
    contractType: '',
    description: '',
    requirements: [],
    skills: [],
    salary: '',
    publishedAt: null,
    source: '',
    startDate: '',
    duration: '',
    rhythm: '',
    studyLevel: '',
    matchReasons: [],
    expiresAt: null,
    verifiedAt: null,
    availability: '',
    discoveredAt: today(),
    status: 'to_analyze',
    notes: '',
    compatibilityScore: null,
    analysis: null,
    coverLetters: null,
    cv: null,
    application: emptyApplication(),
    lastActionAt: today(),
    createdAt: now,
    updatedAt: now,
  }
}

/*
 * Hydratation : un enregistrement créé par une version antérieure (IndexedDB ou sauvegarde JSON) n'a pas les champs
 * ajoutés depuis, et une sauvegarde modifiée à la main peut contenir n'importe quoi. Un champ absent ou du mauvais
 * type prend sa valeur par défaut, sans toucher au reste : une seule offre abîmée rendait la page entière blanche.
 */
type Obj = Record<string, unknown>
export const isRecord = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)

/** Un défaut `null` accepte toute valeur : les champs concernés sont contrôlés à part. */
function conform<T extends object>(base: T, raw: unknown): T {
  if (!isRecord(raw)) return base
  const out: Obj = { ...raw }
  for (const [key, fallback] of Object.entries(base) as Array<[string, unknown]>) {
    const v = raw[key]
    if (fallback === null) out[key] = v ?? null
    else if (Array.isArray(fallback)) out[key] = Array.isArray(v) ? v : fallback
    else if (typeof fallback === 'object') out[key] = conform(fallback as Obj, v)
    else out[key] = typeof v === typeof fallback ? v : fallback
  }
  return out as T
}

const oneOf = <T extends string>(allowed: readonly T[], value: T, fallback: T): T => (allowed.includes(value) ? value : fallback)

const emptyLetters = (): CoverLetters => ({ full: '', short: '', emailSubject: '', email: '', linkedin: '', generatedAt: nowIso() })
const emptyEvent = (): ContactEvent => ({ id: uid(), date: today(), channel: 'other', note: '' })

export function hydrateProfile(p: unknown): Profile {
  return conform(emptyProfile(), p)
}

const isPlace = (v: unknown): v is Place =>
  isRecord(v) &&
  [v.query, v.code, v.name, v.department, v.postalCode].every((x) => typeof x === 'string') &&
  Number.isFinite(v.lat) && Number.isFinite(v.lon)

export function hydrateSettings(s: unknown): AppSettings {
  const settings = conform(emptySettings(), s)
  return { ...settings, place: isPlace(settings.place) ? settings.place : null }
}

export function hydrateJob(j: unknown): JobOffer {
  const job = conform(emptyJob(), j)
  return {
    ...job,
    status: oneOf(ALL_STATUSES, job.status, 'to_analyze'),
    availability: oneOf(['', 'open', 'expired', 'doubtful'], job.availability, ''),
    analysis: isRecord(job.analysis) ? conform(emptyAnalysis(), job.analysis) : null,
    coverLetters: isRecord(job.coverLetters) ? conform(emptyLetters(), job.coverLetters) : null,
    cv: isRecord(job.cv) ? conform(emptyCv(), job.cv) : null,
  }
}

export function hydrateCriteria(c: unknown): SearchCriteria {
  const criteria = conform(emptyCriteria(), c)
  return {
    ...criteria,
    remote: oneOf(Object.keys(REMOTE_LABELS) as RemoteMode[], criteria.remote, 'any'),
    // Une recherche antérieure à `maxAgeDays` n'avait aucune limite d'ancienneté : on conserve ce comportement.
    maxAgeDays: isRecord(c) && typeof c.maxAgeDays === 'number' ? c.maxAgeDays : 0,
  }
}

export function hydrateCompany(c: unknown): Company {
  const company = conform(emptyCompany(''), c)
  return {
    ...company,
    prospectStatus: oneOf(ALL_PROSPECT_STATUSES, company.prospectStatus, 'none'),
    contacts: company.contacts.filter(isRecord).map((raw) => {
      const contact = conform(emptyContact(), raw)
      const history = contact.history.filter(isRecord).map((e) => conform(emptyEvent(), e))
      return { ...contact, history: history.map((e) => ({ ...e, channel: oneOf(Object.keys(CHANNEL_LABELS) as ContactChannel[], e.channel, 'other') })) }
    }),
  }
}
