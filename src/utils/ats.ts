import type { CvKeyword, JobOffer, Profile, TailoredCv } from '../types'

/**
 * Estimation du passage d'un CV dans un logiciel de tri de candidatures (ATS).
 *
 * Il n'existe pas de score ATS universel : chaque logiciel (Workday, Taleo, Teamtailor…) a ses règles, et les
 * outils d'IA de présélection ne publient pas les leurs. On mesure donc ce qu'ils vérifient tous : la présence
 * des mots-clés de l'offre, l'intitulé du poste, des rubriques standard, des coordonnées lisibles et une longueur
 * raisonnable. Le calcul est fait ici, à partir du texte réel du CV, et non déclaré par Claude.
 */
export const ATS_TARGET = 80

const WEIGHTS = { keywords: 70, title: 10, sections: 10, contact: 5, length: 5 } as const

export interface KeywordResult {
  term: string
  importance: CvKeyword['importance']
  found: boolean
  /** Le mot-clé apparaît dans une expérience ou un projet, et pas seulement dans la liste de compétences. */
  inContext: boolean
  count: number
}

export interface AtsCheck {
  id: keyof typeof WEIGHTS
  label: string
  points: number
  max: number
  detail: string
}

export interface AtsReport {
  /** Score sur 100, ou null si l'offre ne donne aucun mot-clé à comparer. */
  score: number | null
  keywords: KeywordResult[]
  checks: AtsCheck[]
  wordCount: number
  /** Mots-clés répétés au point de ressembler à du bourrage, que certains ATS pénalisent. */
  overused: string[]
}

/** Normalisation commune au CV et aux mots-clés : sans accents ni ponctuation, mais en gardant « C++ » et « C# ». */
export function atsNormalize(text: string): string {
  const flat = text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    // Lettre élidée (« c'est », « l'offre ») et « R&D » : sans cela, « C » et « R » passeraient pour des langages cités.
    .replace(/(?<![a-z0-9])(?:[cdjlmnst]|(?:jus|lors|puis|quoi)?qu)[’']/g, ' ')
    .replace(/(?<![a-z0-9])([a-z])\s?&\s?([a-z])(?![a-z0-9+#])/g, '$1$2')
    .replace(/[^a-z0-9+#]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  return flat ? ` ${flat} ` : ' '
}

function countOccurrences(haystack: string, needle: string): number {
  let count = 0
  let from = 0
  for (;;) {
    const at = haystack.indexOf(needle, from)
    if (at === -1) return count
    count++
    from = at + needle.length - 1
  }
}

/** Nombre d'occurrences d'un terme (ou de l'une de ses variantes), au singulier comme au pluriel. */
export function countTerm(normalizedText: string, forms: string[]): number {
  let best = 0
  for (const form of forms) {
    const f = atsNormalize(form).trim()
    if (!f) continue
    const plural = f.endsWith('s') ? f.slice(0, -1) : `${f}s`
    best = Math.max(best, countOccurrences(normalizedText, ` ${f} `) + (plural.length > 1 ? countOccurrences(normalizedText, ` ${plural} `) : 0))
  }
  return best
}

export function cvSkillsText(cv: TailoredCv): string {
  return cv.skills.map((g) => `${g.label} ${g.items.join(' ')}`).join(' \n ')
}

/**
 * Tout le CV sauf la liste de compétences : titre, résumé, expériences, projets, formation. Un mot-clé employé là
 * « compte » davantage, pour un recruteur comme pour un ATS, qu'une simple mention dans une liste.
 */
export function cvContextText(cv: TailoredCv): string {
  return [
    cv.headline,
    cv.summary,
    ...cv.experiences.map((e) => [e.title, e.organization, ...e.bullets].join(' ')),
    ...cv.projects.map((p) => [p.name, p.context, ...p.bullets, ...p.technologies].join(' ')),
    ...cv.education.map((e) => [e.degree, e.school, e.location, ...e.details].join(' ')),
    ...cv.certifications,
  ].join(' \n ')
}

/** Tout le texte visible du CV, hors coordonnées (elles viennent du profil). */
export function cvFullText(cv: TailoredCv): string {
  return [cvContextText(cv), cvSkillsText(cv), ...cv.languages, ...cv.interests].join(' \n ')
}

/** Mots-clés à vérifier : ceux relevés par Claude dans l'offre, plus les compétences enregistrées sur l'offre. */
export function offerKeywords(cv: TailoredCv, job: Pick<JobOffer, 'skills'>): CvKeyword[] {
  const result: CvKeyword[] = []
  const seen = new Set<string>()
  const push = (k: CvKeyword) => {
    const key = atsNormalize(k.term).trim()
    if (!key || seen.has(key)) return
    seen.add(key)
    result.push(k)
  }
  cv.keywords.forEach(push)
  job.skills.forEach((term) => push({ term, variants: [], importance: 'required' }))
  return result
}

/** Mots de l'intitulé qui ne disent rien du métier : contrat, genre, articles. */
const TITLE_NOISE = new Set([
  'alternant', 'alternante', 'alternants', 'alternance', 'apprenti', 'apprentie', 'apprentissage', 'stage', 'stagiaire',
  'contrat', 'professionnalisation', 'pro', 'cdi', 'cdd', 'h', 'f', 'x', 'en', 'de', 'du', 'des', 'la', 'le', 'les',
  'et', 'd', 'l', 'a', 'au', 'aux', 'un', 'une', 'pour', 'sur', 'ou', 'e', 'ne', 'se', 'euse', 'trice', 'bac', 'mois',
])

export function titleWords(title: string): string[] {
  return [...new Set(atsNormalize(title).trim().split(' ').filter((w) => w.length > 1 && !TITLE_NOISE.has(w) && !/^\d+$/.test(w)))]
}

function wordCount(text: string): number {
  return text.split(/\s+/).filter((w) => /[\p{L}\d]/u.test(w)).length
}

export function computeAts(cv: TailoredCv, job: Pick<JobOffer, 'title' | 'skills'>, profile: Pick<Profile, 'firstName' | 'lastName' | 'email' | 'phone'>): AtsReport {
  const full = atsNormalize(cvFullText(cv))
  const context = atsNormalize(cvContextText(cv))
  const keywords = offerKeywords(cv, job).map((k): KeywordResult => {
    const forms = [k.term, ...k.variants]
    const count = countTerm(full, forms)
    return { term: k.term, importance: k.importance, found: count > 0, inContext: countTerm(context, forms) > 0, count }
  })

  const checks: AtsCheck[] = []
  const weightOf = (k: KeywordResult) => (k.importance === 'required' ? 2 : 1)
  const total = keywords.reduce((s, k) => s + weightOf(k), 0)
  const matched = keywords.reduce((s, k) => s + (k.found ? weightOf(k) : 0), 0)
  const required = keywords.filter((k) => k.importance === 'required')
  checks.push({
    id: 'keywords',
    label: "Mots-clés de l'offre",
    max: WEIGHTS.keywords,
    points: total ? (WEIGHTS.keywords * matched) / total : 0,
    detail: total
      ? `${keywords.filter((k) => k.found).length} sur ${keywords.length} présents, dont ${required.filter((k) => k.found).length} sur ${required.length} indispensables.`
      : "Aucun mot-clé relevé dans l'offre.",
  })

  const words = titleWords(job.title)
  const headline = atsNormalize(`${cv.headline} ${cv.summary}`)
  const titleHits = words.filter((w) => countTerm(headline, [w]) > 0)
  checks.push({
    id: 'title',
    label: 'Intitulé du poste repris',
    max: WEIGHTS.title,
    points: words.length ? (WEIGHTS.title * titleHits.length) / words.length : WEIGHTS.title,
    detail: words.length
      ? titleHits.length === words.length
        ? 'Le titre du CV reprend les termes de l’intitulé.'
        : `Absents du titre et du résumé : ${words.filter((w) => !titleHits.includes(w)).join(', ')}.`
      : 'Intitulé de l’offre non renseigné.',
  })

  const sections = [
    ['un résumé', cv.summary.trim() !== ''],
    ['des compétences', cv.skills.some((g) => g.items.length > 0)],
    ['des expériences ou projets', cv.experiences.length + cv.projects.length > 0],
    ['une formation', cv.education.length > 0],
  ] as const
  const missingSections = sections.filter(([, ok]) => !ok).map(([label]) => label)
  checks.push({
    id: 'sections',
    label: 'Rubriques standard',
    max: WEIGHTS.sections,
    points: (WEIGHTS.sections * (sections.length - missingSections.length)) / sections.length,
    detail: missingSections.length ? `Il manque ${missingSections.join(', ')}.` : 'Résumé, compétences, expériences et formation présents.',
  })

  const contact = [
    ['votre nom', `${profile.firstName}${profile.lastName}`.trim() !== ''],
    ['votre e-mail', profile.email.trim() !== ''],
    ['votre téléphone', profile.phone.trim() !== ''],
  ] as const
  const missingContact = contact.filter(([, ok]) => !ok).map(([label]) => label)
  checks.push({
    id: 'contact',
    label: 'Coordonnées',
    max: WEIGHTS.contact,
    points: (WEIGHTS.contact * (contact.length - missingContact.length)) / contact.length,
    detail: missingContact.length ? `Renseignez ${missingContact.join(', ')} dans votre profil.` : 'Nom, e-mail et téléphone présents.',
  })

  const count = wordCount(cvFullText(cv))
  const lengthPoints = count >= 250 && count <= 900 ? WEIGHTS.length : (count >= 150 && count < 250) || (count > 900 && count <= 1100) ? WEIGHTS.length / 2 : 0
  checks.push({
    id: 'length',
    label: 'Longueur',
    max: WEIGHTS.length,
    points: lengthPoints,
    detail: count < 250 ? `${count} mots : trop court pour couvrir l'offre.` : count > 900 ? `${count} mots : au-delà d'une à deux pages.` : `${count} mots : une page bien remplie.`,
  })

  const overused = keywords.filter((k) => k.count > 6).map((k) => k.term)
  const score = keywords.length ? Math.round(checks.reduce((s, c) => s + c.points, 0)) : null
  return { score, keywords, checks, wordCount: count, overused }
}
