import type { TailoredCv } from '../types'

/**
 * Vérification orthographique et grammaticale par l'API publique de LanguageTool (api.languagetool.org).
 * Appel déclenché uniquement par l'utilisateur. N'est envoyé que le texte du CV : il ne contient ni nom ni
 * coordonnées, qui viennent du profil. Limites du service gratuit : 20 requêtes et 75 Ko par minute, 20 Ko par texte.
 */
const ENDPOINT = 'https://api.languagetool.org/v2/check'
const MAX_CHARS = 19_000

/** Chemin d'un texte dans le CV, ex. ['experiences', 0, 'bullets', 2]. */
export type CvPath = Array<string | number>

export interface SpellIssue {
  id: string
  path: CvPath
  /** Position de l'erreur dans le texte de ce champ. */
  offset: number
  length: number
  original: string
  message: string
  replacements: string[]
  /** Texte du champ autour de l'erreur, pour la situer. */
  context: string
}

interface Segment {
  path: CvPath
  text: string
  start: number
}

/** Tous les textes du CV, avec leur chemin, dans l'ordre d'affichage. */
export function cvSegments(cv: TailoredCv): Array<{ path: CvPath; text: string }> {
  const out: Array<{ path: CvPath; text: string }> = []
  const add = (path: CvPath, text: string) => {
    if (text.trim()) out.push({ path, text })
  }
  add(['headline'], cv.headline)
  add(['summary'], cv.summary)
  cv.skills.forEach((g, i) => {
    add(['skills', i, 'label'], g.label)
    g.items.forEach((s, j) => add(['skills', i, 'items', j], s))
  })
  cv.experiences.forEach((e, i) => {
    add(['experiences', i, 'title'], e.title)
    e.bullets.forEach((b, j) => add(['experiences', i, 'bullets', j], b))
  })
  cv.projects.forEach((p, i) => {
    add(['projects', i, 'name'], p.name)
    add(['projects', i, 'context'], p.context)
    p.bullets.forEach((b, j) => add(['projects', i, 'bullets', j], b))
  })
  cv.education.forEach((e, i) => {
    add(['education', i, 'degree'], e.degree)
    e.details.forEach((d, j) => add(['education', i, 'details', j], d))
  })
  cv.certifications.forEach((c, i) => add(['certifications', i], c))
  cv.languages.forEach((l, i) => add(['languages', i], l))
  cv.interests.forEach((l, i) => add(['interests', i], l))
  return out
}

export function getAtPath(root: unknown, path: CvPath): unknown {
  return path.reduce<unknown>((node, key) => (node && typeof node === 'object' ? (node as Record<string | number, unknown>)[key] : undefined), root)
}

/** Copie du CV avec une valeur remplacée : les objets et tableaux traversés sont recopiés, le reste est partagé. */
export function setAtPath<T>(root: T, path: CvPath, value: unknown): T {
  const [key, ...rest] = path
  if (key === undefined) return value as T
  const node = root as unknown as Record<string | number, unknown>
  const copy = (Array.isArray(root) ? [...(root as unknown[])] : { ...node }) as Record<string | number, unknown>
  copy[key] = setAtPath(node[key], rest, value)
  return copy as unknown as T
}

/**
 * Mots que le correcteur ne connaît pas mais qui sont voulus : technologies, noms d'écoles et d'entreprises,
 * mots-clés de l'offre. Sans ce filtre, « full-stack », « IGENSIA » ou « PostgreSQL » seraient signalés.
 */
function knownWords(cv: TailoredCv, extra: string[]): Set<string> {
  const terms = [
    ...extra,
    ...cv.skills.flatMap((g) => g.items),
    ...cv.keywords.flatMap((k) => [k.term, ...k.variants]),
    ...cv.projects.flatMap((p) => [p.name, ...p.technologies]),
    ...cv.experiences.map((e) => e.organization),
    ...cv.education.map((e) => e.school),
  ]
  return new Set(terms.flatMap((t) => t.toLowerCase().split(/[^\p{L}\d]+/u)).filter(Boolean))
}

/** Sigle, nom de produit ou terme technique : majuscule au milieu, chiffre ou ponctuation interne. */
const looksTechnical = (word: string) => /\p{Lu}.*\p{Lu}|\d|[.#+_/]/u.test(word)

export async function checkCvSpelling(cv: TailoredCv, extraKnown: string[] = [], signal?: AbortSignal): Promise<SpellIssue[]> {
  const known = knownWords(cv, extraKnown)
  // Une ligne vide entre deux champs : LanguageTool ne relie pas une phrase à la suivante.
  const segments: Segment[] = []
  let text = ''
  for (const s of cvSegments(cv)) {
    if (text.length + s.text.length + 2 > MAX_CHARS) break
    segments.push({ ...s, start: text.length })
    text += `${s.text}\n\n`
  }
  if (!text.trim()) return []

  let response: Response
  try {
    response = await fetch(ENDPOINT, {
      method: 'POST',
      signal,
      body: new URLSearchParams({ text, language: 'fr', enabledOnly: 'false' }),
    })
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') throw e
    throw new Error('Service de correction injoignable. Vérifiez votre connexion, puis réessayez.')
  }
  if (response.status === 429) throw new Error('Trop de vérifications en peu de temps : patientez une minute, puis réessayez.')
  if (!response.ok) throw new Error(`Le service de correction a répondu par une erreur (${response.status}).`)

  const data = (await response.json()) as { matches?: Array<{ message?: string; offset?: number; length?: number; replacements?: Array<{ value?: string }>; rule?: { issueType?: string } }> }
  const issues: SpellIssue[] = []
  for (const [index, m] of (data.matches ?? []).entries()) {
    const offset = m.offset ?? -1
    const length = m.length ?? 0
    const segment = [...segments].reverse().find((s) => s.start <= offset)
    if (!segment || offset + length > segment.start + segment.text.length) continue
    const local = offset - segment.start
    // Typographie seule (espaces, guillemets) : sans effet sur un ATS, on ne la signale pas.
    if (m.rule?.issueType === 'whitespace' || m.rule?.issueType === 'typographical') continue
    const word = segment.text.slice(local, local + length)
    if (m.rule?.issueType === 'misspelling' && (looksTechnical(word) || word.toLowerCase().split(/[^\p{L}\d]+/u).every((w) => !w || known.has(w)))) continue
    issues.push({
      id: `${index}-${offset}`,
      path: segment.path,
      offset: local,
      length,
      original: segment.text.slice(local, local + length),
      message: m.message ?? 'Erreur possible',
      replacements: (m.replacements ?? []).map((r) => r.value ?? '').filter(Boolean).slice(0, 3),
      context: segment.text,
    })
  }
  return issues
}

/** Applique une correction ; renvoie le CV corrigé, ou null si le texte a changé depuis la vérification. */
export function applySpellFix(cv: TailoredCv, issue: SpellIssue, replacement: string): TailoredCv | null {
  const current = getAtPath(cv, issue.path)
  if (typeof current !== 'string' || current.slice(issue.offset, issue.offset + issue.length) !== issue.original) return null
  return setAtPath(cv, issue.path, current.slice(0, issue.offset) + replacement + current.slice(issue.offset + issue.length))
}

/** Après une correction, décale les erreurs suivantes du même champ. */
export function shiftIssues(issues: SpellIssue[], fixed: SpellIssue, replacement: string): SpellIssue[] {
  const delta = replacement.length - fixed.length
  const samePath = (a: CvPath, b: CvPath) => a.length === b.length && a.every((k, i) => k === b[i])
  return issues
    .filter((i) => i.id !== fixed.id)
    .map((i) => (samePath(i.path, fixed.path) && i.offset > fixed.offset ? { ...i, offset: i.offset + delta } : i))
}
