import type { ClaudeAnalysis, CoverLetters, CvKeyword, JobAvailability, TailoredCv } from '../types'
import { emptyAnalysis, emptyCv } from '../lib/factories'
import { coerceIsoDate, nowIso } from '../utils/dates'
import { normalizeContractType, normalizeText, unique } from '../utils/text'
import { toSafeHttpUrl } from '../utils/url'
import { isEmail, type ContactInput } from '../utils/contacts'

export interface RawCompany {
  name: string
  sector: string
  location: string
  website: string
  careersUrl: string
  description: string
  compatibilityReasons: string[]
  sources: string[]
  notes: string
  contacts: ContactInput[]
}

export interface RawJob {
  companyName: string
  title: string
  url: string
  location: string
  contractType: string
  description: string
  requirements: string[]
  skills: string[]
  salary: string
  publishedAt: string | null
  source: string
  startDate: string
  duration: string
  rhythm: string
  studyLevel: string
  /** Estimation rapide (0-100) donnée par une recherche, sans analyse détaillée. */
  matchScore: number | null
  matchReasons: string[]
  expiresAt: string | null
  verifiedAt: string | null
  availability: JobAvailability
  analysis: ClaudeAnalysis | null
  coverLetters: CoverLetters | null
  cv: TailoredCv | null
}

export interface ParsedPayload {
  companies: RawCompany[]
  jobs: RawJob[]
  /** Analyse / lettres fournies sans offre (cible = offre depuis laquelle l'import est lancé). */
  loneAnalysis: ClaudeAnalysis | null
  loneLetters: CoverLetters | null
  loneCv: TailoredCv | null
  /** Index de l'offre "singulière" (clé `job`) dans `jobs`, si présente. */
  primaryJobIndex: number | null
  /** Vrai si la première entreprise vient de la clé singulière `company` : c'est elle que la réponse concerne. */
  hasPrimaryCompany: boolean
  warnings: string[]
}

export type ParseResult = { ok: true; payload: ParsedPayload } | { ok: false; error: string }

type Obj = Record<string, unknown>

const KNOWN_KEYS = ['companies', 'jobs', 'company', 'job', 'analysis', 'coverLetters', 'cv']

function isObj(v: unknown): v is Obj {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

/** Valeurs que Claude écrit parfois à la place d'un champ vide : on les traite comme « inconnu ». */
const PLACEHOLDER =
  /^(non (disponible|renseign[ée]e?|pr[ée]cis[ée]e?|communiqu[ée]e?|indiqu[ée]e?|sp[ée]cifi[ée]e?|trouv[ée]e?|mentionn[ée]e?)|n\/?a|n\.?c\.?|inconnue?|vide|null|undefined|none|-+|—|\?+|\.{3}|…)\.?$/i

function str(v: unknown): string {
  if (typeof v === 'string') {
    const s = v.trim()
    return PLACEHOLDER.test(s) ? '' : s
  }
  if (typeof v === 'number' || typeof v === 'boolean') return String(v)
  return ''
}

/** URL http(s) uniquement : une valeur illisible est écartée avec un avertissement. */
function httpUrl(v: unknown, warnings: string[], label: string): string {
  const raw = str(v)
  if (!raw) return ''
  const safe = toSafeHttpUrl(raw)
  if (!safe) warnings.push(`${label} : adresse "${raw.slice(0, 80)}" invalide, ignorée.`)
  return safe
}

/** Score 0-100 : accepte "85", "85 %", "85/100" ; borne les valeurs hors limites. */
function score(v: unknown, warnings: string[], label: string): number | null {
  if (v === null || v === undefined || v === '') return null
  const n = typeof v === 'number' ? v : Number(String(v).replace(',', '.').replace(/\s*(%|\/\s*100)\s*$/, ''))
  if (!Number.isFinite(n)) {
    if (str(v)) warnings.push(`${label} : score "${str(v)}" illisible, ignoré.`)
    return null
  }
  if (n < 0 || n > 100) warnings.push(`${label} : score ${n} hors de 0-100, borné automatiquement.`)
  return Math.round(Math.min(100, Math.max(0, n)))
}

function availability(v: unknown): JobAvailability {
  const raw = str(v)
  // Modèle recopié tel quel (« open | expired | doubtful ») : aucune information.
  if (raw.includes('|')) return ''
  const n = normalizeText(raw)
  if (!n) return ''
  if (/dout|suspect|doubt|scam|fraud|arnaque/.test(n)) return 'doubtful'
  if (/expir|closed|close|retir|pourvu|ferme|clotur|plus en ligne|hors ligne|indisponible|unavailable|inactive|filled/.test(n)) return 'expired'
  if (/open|ouvert|en ligne|online|active|disponible|available/.test(n)) return 'open'
  return ''
}

function strList(v: unknown): string[] {
  if (Array.isArray(v)) return unique(v.map((x) => (isObj(x) ? str(x.url ?? x.name ?? x.title) : str(x))).filter(Boolean))
  const s = str(v)
  return s ? unique(s.split(/[,;\n]/).map((x) => x.trim())) : []
}

/** Extrait tous les objets JSON candidats d'un texte : texte entier, blocs ```json, puis accolades équilibrées. */
export function extractJsonCandidates(text: string): { values: unknown[]; lastError: string } {
  const values: unknown[] = []
  let lastError = ''
  const tryParse = (s: string): boolean => {
    try {
      values.push(JSON.parse(s))
      return true
    } catch (e) {
      lastError = e instanceof Error ? e.message : String(e)
      return false
    }
  }

  const trimmed = text.trim()
  if (tryParse(trimmed)) return { values, lastError }

  const fence = /```(?:json|JSON)?\s*([\s\S]*?)```/g
  let m: RegExpExecArray | null
  while ((m = fence.exec(text)) !== null) {
    const body = (m[1] ?? '').trim()
    if (body.startsWith('{') || body.startsWith('[')) tryParse(body)
  }
  if (values.length) return { values, lastError }

  // Balayage des accolades équilibrées (en ignorant celles des chaînes).
  let i = 0
  while (i < text.length) {
    if (text[i] !== '{') {
      i++
      continue
    }
    let depth = 0
    let inString = false
    let end = -1
    for (let j = i; j < text.length; j++) {
      const c = text[j]
      if (inString) {
        if (c === '\\') j++
        else if (c === '"') inString = false
      } else if (c === '"') inString = true
      else if (c === '{') depth++
      else if (c === '}' && --depth === 0) {
        end = j
        break
      }
    }
    if (end === -1) break
    if (tryParse(text.slice(i, end + 1))) i = end + 1
    else i++
  }
  return { values, lastError }
}

function normalizeAnalysis(raw: unknown, warnings: string[], label: string): ClaudeAnalysis | null {
  if (!isObj(raw)) return null
  const a = emptyAnalysis()
  a.compatibilityScore = score(raw.compatibilityScore ?? raw.score, warnings, label)
  a.scoreExplanation = str(raw.scoreExplanation ?? raw.explanation)
  a.matchingSkills = strList(raw.matchingSkills)
  a.missingSkills = strList(raw.missingSkills)
  a.strengths = strList(raw.strengths)
  a.weaknesses = strList(raw.weaknesses)
  a.keyPoints = strList(raw.keyPoints ?? raw.keyPointsToHighlight)
  a.applicationArguments = strList(raw.applicationArguments ?? raw.arguments)
  a.recommendation = str(raw.recommendation)
  a.sources = strList(raw.sources)
  const ci = isObj(raw.companyInsights) ? raw.companyInsights : {}
  a.companyInsights = {
    activities: str(ci.activities),
    products: str(ci.products),
    recentProjects: str(ci.recentProjects),
    careersUrl: str(ci.careersUrl),
  }
  a.analyzedAt = nowIso()
  return a
}

function normalizeLetters(raw: unknown): CoverLetters | null {
  if (!isObj(raw)) return null
  const email = isObj(raw.email) ? raw.email : null
  const letters: CoverLetters = {
    full: str(raw.full ?? raw.letter),
    short: str(raw.short),
    emailSubject: str(raw.emailSubject ?? email?.subject),
    email: str(email ? email.body : raw.email),
    linkedin: str(raw.linkedin ?? raw.linkedinMessage),
    generatedAt: nowIso(),
  }
  return letters.full || letters.short || letters.email || letters.linkedin ? letters : null
}

/** Liste de lignes : un tableau, ou un texte à raison d'une ligne par élément (les virgules d'une phrase sont gardées). */
function lines(v: unknown): string[] {
  if (Array.isArray(v)) return unique(v.map((x) => (isObj(x) ? str(x.text ?? x.name ?? x.title ?? x.label) : str(x))).filter(Boolean))
  return unique(str(v).split(/\n+/).map((x) => x.replace(/^[-•*]\s*/, '').trim()).filter(Boolean))
}

const objects = (v: unknown): Obj[] => (Array.isArray(v) ? v.filter(isObj) : [])

function cvSkills(raw: unknown): TailoredCv['skills'] {
  // Trois écritures tolérées : [{ label, items }], une simple liste, ou { "Langages": [...], "Outils": [...] }.
  if (Array.isArray(raw)) {
    if (raw.every((x) => !isObj(x))) {
      const items = strList(raw)
      return items.length ? [{ label: 'Compétences', items }] : []
    }
    return objects(raw)
      .map((g) => ({ label: str(g.label ?? g.name ?? g.category) || 'Compétences', items: strList(g.items ?? g.skills ?? g.values) }))
      .filter((g) => g.items.length > 0)
  }
  if (isObj(raw)) {
    return Object.entries(raw)
      .map(([label, items]) => ({ label: label.trim(), items: strList(items) }))
      .filter((g) => g.label && g.items.length > 0)
  }
  return []
}

function cvKeywords(raw: unknown): CvKeyword[] {
  if (!Array.isArray(raw)) return []
  const keywords: CvKeyword[] = []
  for (const k of raw) {
    const term = isObj(k) ? str(k.term ?? k.keyword ?? k.name) : str(k)
    if (!term || keywords.some((x) => normalizeText(x.term) === normalizeText(term))) continue
    const importance = isObj(k) && /prefer|apprec|bonus|plus|souhait|nice|option/i.test(str(k.importance)) ? 'preferred' : 'required'
    keywords.push({ term, variants: isObj(k) ? lines(k.variants ?? k.synonyms) : [], importance })
  }
  return keywords
}

function normalizeCv(raw: unknown, warnings: string[], label: string): TailoredCv | null {
  if (!isObj(raw)) return null
  const cv: TailoredCv = {
    ...emptyCv(),
    headline: str(raw.headline ?? raw.title),
    summary: str(raw.summary ?? raw.profile),
    skills: cvSkills(raw.skills),
    experiences: objects(raw.experiences ?? raw.experience).map((e) => ({
      title: str(e.title ?? e.position ?? e.role),
      organization: str(e.organization ?? e.company ?? e.employer),
      location: str(e.location),
      start: str(e.start ?? e.startDate),
      end: str(e.end ?? e.endDate),
      bullets: lines(e.bullets ?? e.missions ?? e.description),
    })).filter((e) => e.title || e.organization),
    projects: objects(raw.projects).map((p) => ({
      name: str(p.name ?? p.title),
      context: str(p.context),
      bullets: lines(p.bullets ?? p.description),
      technologies: strList(p.technologies ?? p.stack),
      link: toSafeHttpUrl(str(p.link ?? p.url)),
    })).filter((p) => p.name),
    education: objects(raw.education).map((e) => ({
      degree: str(e.degree ?? e.title ?? e.diploma),
      school: str(e.school ?? e.institution),
      location: str(e.location),
      start: str(e.start ?? e.startDate),
      end: str(e.end ?? e.endDate),
      details: lines(e.details ?? e.description),
    })).filter((e) => e.degree || e.school),
    certifications: lines(raw.certifications),
    languages: lines(raw.languages),
    interests: lines(raw.interests),
    keywords: cvKeywords(raw.keywords),
    changes: lines(raw.changes),
    toConfirm: lines(raw.toConfirm),
  }
  if (!cv.summary && !cv.skills.length && !cv.experiences.length && !cv.projects.length && !cv.education.length) {
    warnings.push(`${label} : CV vide (ni résumé, ni compétences, ni expériences, ni formation), ignoré.`)
    return null
  }
  if (!cv.keywords.length) warnings.push(`${label} : aucun mot-clé de l'offre fourni, le score ATS ne pourra s'appuyer que sur les compétences enregistrées sur l'offre.`)
  return cv
}

function normalizeContacts(raw: unknown, warnings: string[], label: string): ContactInput[] {
  if (!Array.isArray(raw)) return []
  const contacts: ContactInput[] = []
  raw.forEach((rc, i) => {
    if (!isObj(rc)) return
    const emailRaw = str(rc.email)
    const email = isEmail(emailRaw) ? emailRaw : ''
    if (emailRaw && !email) warnings.push(`${label}.contacts[${i}] : adresse e-mail "${emailRaw.slice(0, 60)}" invalide, ignorée.`)
    const name = str(rc.name ?? rc.fullName)
    if (!name && !email) {
      warnings.push(`${label}.contacts[${i}] : contact sans nom ni e-mail, ignoré.`)
      return
    }
    contacts.push({
      name: name || email,
      role: str(rc.role ?? rc.title),
      email,
      phone: str(rc.phone),
      linkedin: httpUrl(rc.linkedin, warnings, `${label}.contacts[${i}].linkedin`),
      source: str(rc.source),
      notes: str(rc.notes),
    })
  })
  return contacts
}

function normalizeCompany(raw: unknown, warnings: string[], label: string): RawCompany | null {
  if (typeof raw === 'string' && raw.trim()) return normalizeCompany({ name: raw }, warnings, label)
  if (!isObj(raw)) return null
  const name = str(raw.name)
  if (!name) {
    warnings.push(`${label} : entreprise sans "name", ignorée.`)
    return null
  }
  return {
    name,
    sector: str(raw.sector),
    location: str(raw.location),
    website: httpUrl(raw.website, warnings, `${label}.website`),
    careersUrl: httpUrl(raw.careersUrl, warnings, `${label}.careersUrl`),
    description: str(raw.description),
    compatibilityReasons: strList(raw.compatibilityReasons),
    sources: strList(raw.sources),
    notes: str(raw.notes),
    contacts: normalizeContacts(raw.contacts, warnings, label),
  }
}

function normalizeJob(raw: unknown, fallbackCompany: string, warnings: string[], label: string): RawJob | null {
  if (!isObj(raw)) return null
  const title = str(raw.title)
  const url = httpUrl(raw.url, warnings, `${label}.url`)
  if (!title && !url) {
    warnings.push(`${label} : offre sans "title" ni "url", ignorée.`)
    return null
  }
  const companyField = raw.companyName ?? raw.company
  const publishedRaw = raw.publishedAt
  const publishedAt = coerceIsoDate(publishedRaw)
  if (str(publishedRaw) && !publishedAt) warnings.push(`${label} : date de publication "${str(publishedRaw)}" illisible, ignorée.`)
  return {
    companyName: (isObj(companyField) ? str(companyField.name) : str(companyField)) || fallbackCompany,
    title,
    url,
    location: str(raw.location),
    contractType: normalizeContractType(str(raw.contractType ?? raw.type)),
    description: str(raw.description),
    requirements: strList(raw.requirements),
    skills: strList(raw.skills),
    salary: str(raw.salary),
    publishedAt,
    source: str(raw.source),
    startDate: str(raw.startDate),
    duration: str(raw.duration),
    rhythm: str(raw.rhythm),
    studyLevel: str(raw.studyLevel ?? raw.level),
    matchScore: score(raw.matchScore, warnings, label),
    matchReasons: strList(raw.matchReasons),
    expiresAt: coerceIsoDate(raw.expiresAt ?? raw.validThrough),
    verifiedAt: coerceIsoDate(raw.verifiedAt),
    availability: availability(raw.availability ?? raw.status),
    analysis: normalizeAnalysis(raw.analysis, warnings, label),
    coverLetters: normalizeLetters(raw.coverLetters),
    cv: normalizeCv(raw.cv, warnings, `${label}.cv`),
  }
}

function mergeCandidate(target: Obj, source: Obj): void {
  for (const key of ['companies', 'jobs']) {
    const add = source[key]
    if (Array.isArray(add)) target[key] = [...(Array.isArray(target[key]) ? (target[key] as unknown[]) : []), ...add]
  }
  for (const key of ['company', 'job', 'analysis', 'coverLetters', 'cv']) {
    if (source[key] !== undefined && target[key] === undefined) target[key] = source[key]
  }
}

export function parseClaudeText(text: string): ParseResult {
  if (!text.trim()) return { ok: false, error: 'Aucun contenu à importer. Collez la réponse de Claude ou son bloc JSON.' }
  const { values, lastError } = extractJsonCandidates(text)
  if (!values.length) {
    return {
      ok: false,
      error: `JSON invalide : ${lastError || 'aucun bloc JSON trouvé'}. Vérifiez que vous avez copié tout le bloc JSON (de « { » jusqu'à « } »), sans virgule finale ni commentaire.`,
    }
  }

  const merged: Obj = {}
  for (const v of values) {
    if (Array.isArray(v)) mergeCandidate(merged, { jobs: v })
    else if (!isObj(v) || !KNOWN_KEYS.some((k) => k in v)) continue
    // Une entreprise isolée ({ "name": …, "jobs": [...] }), récupérée d'une réponse tronquée : ses offres gardent leur entreprise.
    else if (typeof v.name === 'string' && Array.isArray(v.jobs) && !('companies' in v) && !('job' in v)) mergeCandidate(merged, { companies: [v] })
    else mergeCandidate(merged, v)
  }
  if (!Object.keys(merged).length) {
    return { ok: false, error: `JSON valide, mais aucune clé attendue (${KNOWN_KEYS.join(', ')}). Ce n'est pas un résultat au format de l'application.` }
  }

  const warnings: string[] = []
  const companies: RawCompany[] = []
  const jobs: RawJob[] = []
  const rawCompanies = Array.isArray(merged.companies) ? merged.companies : []
  const singleCompany = normalizeCompany(merged.company, warnings, 'company')
  if (singleCompany) companies.push(singleCompany)

  rawCompanies.forEach((rc, i) => {
    const label = `companies[${i}]`
    const company = normalizeCompany(rc, warnings, label)
    if (!company) return
    companies.push(company)
    const nested = isObj(rc) && Array.isArray(rc.jobs) ? rc.jobs : []
    nested.forEach((rj, j) => {
      const job = normalizeJob(rj, company.name, warnings, `${label}.jobs[${j}]`)
      if (job) jobs.push(job)
    })
  })

  let primaryJobIndex: number | null = null
  if (merged.job !== undefined) {
    const job = normalizeJob(merged.job, singleCompany?.name ?? '', warnings, 'job')
    if (job) {
      primaryJobIndex = jobs.length
      jobs.push(job)
    }
  }
  const topLevelJobs = Array.isArray(merged.jobs) ? merged.jobs : []
  topLevelJobs.forEach((rj, i) => {
    const job = normalizeJob(rj, '', warnings, `jobs[${i}]`)
    if (job) jobs.push(job)
  })

  const analysis = normalizeAnalysis(merged.analysis, warnings, 'analysis')
  const letters = normalizeLetters(merged.coverLetters)
  const cv = normalizeCv(merged.cv, warnings, 'cv')
  let loneAnalysis: ClaudeAnalysis | null = null
  let loneLetters: CoverLetters | null = null
  let loneCv: TailoredCv | null = null
  const primary = primaryJobIndex === null ? undefined : jobs[primaryJobIndex]
  if (primary) {
    primary.analysis = primary.analysis ?? analysis
    primary.coverLetters = primary.coverLetters ?? letters
    primary.cv = primary.cv ?? cv
  } else {
    loneAnalysis = analysis
    loneLetters = letters
    loneCv = cv
  }

  if (!companies.length && !jobs.length && !loneAnalysis && !loneLetters && !loneCv) {
    return { ok: false, error: 'Le JSON est valide mais ne contient aucune entreprise, offre, analyse, lettre ou CV exploitable.' }
  }
  return { ok: true, payload: { companies, jobs, loneAnalysis, loneLetters, loneCv, primaryJobIndex, hasPrimaryCompany: singleCompany !== null, warnings } }
}
