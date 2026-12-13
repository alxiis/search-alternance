import type { Company, JobOffer } from '../types'
import { emptyCompany, emptyJob } from '../lib/factories'
import { companyKey, findCompanyByName, findDuplicateJob, type DuplicateReason } from '../utils/dedupe'
import { nowIso, today } from '../utils/dates'
import { normalizeText, unique } from '../utils/text'
import { mergeContacts } from '../utils/contacts'
import type { ParsedPayload, RawCompany, RawJob } from './claudeParser'

export interface CompanyImportItem {
  key: string
  kind: 'company'
  raw: RawCompany
  existingId: string | null
  /** Vrai si la correspondance vient de l'entreprise ciblée par le prompt, et non de son nom. */
  isTarget: boolean
  selected: boolean
}

export interface JobImportItem {
  key: string
  kind: 'job'
  raw: RawJob
  existingId: string | null
  /** null si la correspondance vient de l'offre ciblée plutôt que d'un doublon détecté. */
  reason: DuplicateReason | null
  isTarget: boolean
  selected: boolean
}

export type ImportItem = CompanyImportItem | JobImportItem

export interface ImportContext {
  companies: Company[]
  jobs: JobOffer[]
  targetJobId?: string
  /** Entreprise depuis laquelle le prompt a été lancé : la réponse lui est rattachée même sous un autre nom. */
  targetCompanyId?: string
}

export interface ImportResult {
  companies: Company[]
  jobs: JobOffer[]
  created: { companies: number; jobs: number }
  updated: { companies: number; jobs: number }
}

const blankCompany = (name: string): RawCompany => ({
  name, sector: '', location: '', website: '', careersUrl: '', description: '', compatibilityReasons: [], sources: [], notes: '', contacts: [],
})

const blankJob = (companyName: string, patch: Partial<RawJob>): RawJob => ({
  companyName,
  title: '',
  url: '',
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
  matchScore: null,
  matchReasons: [],
  expiresAt: null,
  verifiedAt: null,
  availability: '',
  analysis: null,
  coverLetters: null,
  cv: null,
  ...patch,
})

export function buildImportPlan(payload: ParsedPayload, ctx: ImportContext): ImportItem[] {
  const items: ImportItem[] = []
  const known = new Map<string, RawCompany>()
  for (const c of payload.companies) known.set(companyKey(c.name), c)
  for (const j of payload.jobs) {
    const k = companyKey(j.companyName)
    if (k && !known.has(k)) known.set(k, blankCompany(j.companyName))
  }
  // L'entreprise visée par le prompt : celle de la clé « company », ou la seule entreprise de la réponse.
  const targetCompany = ctx.targetCompanyId ? ctx.companies.find((c) => c.id === ctx.targetCompanyId) : undefined
  const primaryCompany = payload.hasPrimaryCompany || payload.companies.length === 1 ? payload.companies[0] : undefined
  known.forEach((raw, k) => {
    const forced = targetCompany && raw === primaryCompany ? targetCompany : null
    const existing = forced ?? findCompanyByName(raw.name, ctx.companies)
    items.push({ key: `company:${k}`, kind: 'company', raw, existingId: existing?.id ?? null, isTarget: Boolean(forced), selected: true })
  })

  const jobs = [...payload.jobs]
  const hasLone = Boolean(payload.loneAnalysis || payload.loneLetters || payload.loneCv)
  if (hasLone && ctx.targetJobId) {
    jobs.push(blankJob('', { analysis: payload.loneAnalysis, coverLetters: payload.loneLetters, cv: payload.loneCv }))
  }
  const loneIndex = jobs.length - 1
  const target = ctx.targetJobId ? ctx.jobs.find((j) => j.id === ctx.targetJobId) : undefined
  const targetIndex = payload.primaryJobIndex ?? (hasLone ? loneIndex : null)

  jobs.forEach((raw, i) => {
    const forced = target && i === targetIndex ? target : null
    const dup = forced ? null : findDuplicateJob({ url: raw.url, title: raw.title, location: raw.location, companyName: raw.companyName }, ctx.jobs, ctx.companies)
    const existing = forced ?? dup?.job ?? null
    items.push({
      key: `job:${i}`,
      kind: 'job',
      raw,
      existingId: existing?.id ?? null,
      reason: dup?.reason ?? null,
      isTarget: Boolean(forced),
      selected: true,
    })
  })
  return items
}

function fill(current: string, incoming: string): string {
  return current.trim() ? current : incoming
}

function mergeCompany(base: Company, raw: RawCompany): Company {
  return {
    ...base,
    sector: fill(base.sector, raw.sector),
    location: fill(base.location, raw.location),
    website: fill(base.website, raw.website),
    careersUrl: fill(base.careersUrl, raw.careersUrl),
    description: fill(base.description, raw.description),
    notes: fill(base.notes, raw.notes),
    contacts: mergeContacts(base.contacts, raw.contacts),
    compatibilityReasons: unique([...base.compatibilityReasons, ...raw.compatibilityReasons]),
    sources: unique([...base.sources, ...raw.sources]),
    updatedAt: nowIso(),
  }
}

function mergeJob(base: JobOffer, raw: RawJob, companyId: string | null): JobOffer {
  const analysis = raw.analysis ?? base.analysis
  // Priorité au score d'une analyse détaillée ; l'estimation d'une recherche ne sert que s'il n'y a rien d'autre.
  const score = raw.analysis?.compatibilityScore ?? base.compatibilityScore ?? (analysis ? null : raw.matchScore)
  const analysed = raw.analysis !== null && raw.analysis.compatibilityScore !== null
  // Une vérification plus récente remplace l'ancienne ; un état sans date est daté du jour de l'import.
  const verifiedAt = raw.verifiedAt ?? (raw.availability ? today() : null)
  const fresher = verifiedAt !== null && (base.verifiedAt === null || verifiedAt >= base.verifiedAt)
  return {
    ...base,
    companyId: base.companyId ?? companyId,
    title: fill(base.title, raw.title),
    url: fill(base.url, raw.url),
    location: fill(base.location, raw.location),
    contractType: fill(base.contractType, raw.contractType),
    description: fill(base.description, raw.description),
    salary: fill(base.salary, raw.salary),
    source: fill(base.source, raw.source),
    startDate: fill(base.startDate, raw.startDate),
    duration: fill(base.duration, raw.duration),
    rhythm: fill(base.rhythm, raw.rhythm),
    studyLevel: fill(base.studyLevel, raw.studyLevel),
    matchReasons: base.matchReasons.length ? base.matchReasons : raw.matchReasons,
    expiresAt: base.expiresAt ?? raw.expiresAt,
    verifiedAt: fresher ? verifiedAt : base.verifiedAt,
    availability: fresher && raw.availability ? raw.availability : base.availability,
    publishedAt: base.publishedAt ?? raw.publishedAt,
    requirements: base.requirements.length ? base.requirements : raw.requirements,
    skills: unique([...base.skills, ...raw.skills]),
    analysis,
    compatibilityScore: score,
    coverLetters: raw.coverLetters ?? base.coverLetters,
    // Un nouveau CV remplace l'ancien ; son numéro de version suit celui du précédent.
    // Les mots-clés de l'offre déjà connus (dont ceux ajoutés à la main) sont conservés même si Claude les omet.
    cv: raw.cv
      ? {
          ...raw.cv,
          keywords: [
            ...raw.cv.keywords,
            ...(base.cv?.keywords ?? []).filter((k) => !raw.cv?.keywords.some((n) => normalizeText(n.term) === normalizeText(k.term))),
          ],
          revision: (base.cv?.revision ?? 0) + 1,
        }
      : base.cv,
    status: base.status === 'to_analyze' && analysed ? 'to_apply' : base.status,
    lastActionAt: today(),
    updatedAt: nowIso(),
  }
}

function newJobFromRaw(raw: RawJob, companyId: string | null): JobOffer {
  return mergeJob(emptyJob(raw.url), { ...raw, url: '' }, companyId)
}

/** Applique les éléments cochés. Fonction pure : renvoie les entités à persister. */
export function applyImportPlan(items: ImportItem[], ctx: ImportContext): ImportResult {
  const companies = new Map(ctx.companies.map((c) => [c.id, c]))
  const jobs = new Map(ctx.jobs.map((j) => [j.id, j]))
  const touchedCompanies = new Set<string>()
  const touchedJobs = new Set<string>()
  const result: ImportResult = { companies: [], jobs: [], created: { companies: 0, jobs: 0 }, updated: { companies: 0, jobs: 0 } }

  const rawByName = new Map<string, RawCompany>()
  // Entreprises rattachées d'office à l'entreprise ciblée, quel que soit le nom donné par Claude.
  const forcedByName = new Map<string, string>()
  for (const it of items) {
    if (it.kind !== 'company') continue
    rawByName.set(companyKey(it.raw.name), it.raw)
    if (it.isTarget && it.existingId) forcedByName.set(companyKey(it.raw.name), it.existingId)
  }

  const ensureCompany = (name: string, count: boolean): string | null => {
    if (!name.trim()) return null
    const raw = rawByName.get(companyKey(name)) ?? blankCompany(name)
    const forcedId = forcedByName.get(companyKey(name))
    const existing = (forcedId ? companies.get(forcedId) : undefined) ?? findCompanyByName(name, [...companies.values()])
    if (existing) {
      if (count && !touchedCompanies.has(existing.id)) result.updated.companies++
      companies.set(existing.id, mergeCompany(existing, raw))
      touchedCompanies.add(existing.id)
      return existing.id
    }
    const created = mergeCompany(emptyCompany(raw.name), raw)
    companies.set(created.id, created)
    touchedCompanies.add(created.id)
    if (count) result.created.companies++
    return created.id
  }

  for (const it of items) {
    if (it.kind === 'company' && it.selected) ensureCompany(it.raw.name, true)
  }
  for (const it of items) {
    if (it.kind !== 'job' || !it.selected) continue
    const companyId = ensureCompany(it.raw.companyName, false)
    // Nouvelle vérification : deux entrées du même import peuvent désigner la même offre.
    const existing =
      (it.existingId ? jobs.get(it.existingId) : undefined) ??
      findDuplicateJob(
        { url: it.raw.url, title: it.raw.title, location: it.raw.location, companyName: it.raw.companyName },
        [...jobs.values()],
        [...companies.values()],
      )?.job
    if (existing) {
      jobs.set(existing.id, mergeJob(existing, it.raw, companyId))
      touchedJobs.add(existing.id)
      result.updated.jobs++
    } else {
      const created = newJobFromRaw(it.raw, companyId)
      jobs.set(created.id, created)
      touchedJobs.add(created.id)
      result.created.jobs++
    }
  }
  result.companies = [...touchedCompanies].map((id) => companies.get(id)).filter((c): c is Company => Boolean(c))
  result.jobs = [...touchedJobs].map((id) => jobs.get(id)).filter((j): j is JobOffer => Boolean(j))
  return result
}
