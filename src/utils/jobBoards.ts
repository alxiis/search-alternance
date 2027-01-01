import type { Place } from '../types'

/**
 * Liens de recherche vers les principaux sites d'offres d'alternance, pré-remplis quand le site le permet.
 * Aucun appel réseau : l'application construit seulement une adresse, que l'utilisateur ouvre lui-même dans un onglet.
 * Paramètres relevés sur chaque site en décembre 2026 : s'ils changent, seul ce fichier est à corriger.
 */
export interface JobBoardLink {
  name: string
  url: string
  /** Ce que le site apporte de particulier à une recherche d'alternance. */
  hint: string
}

export interface JobBoardQuery {
  /** Métier recherché (« Développeur web »). */
  what: string
  /** Ville. */
  where: string
  /** Rayon souhaité autour de la ville (0 : non précisé). */
  radiusKm?: number
  /** Commune localisée, nécessaire à La bonne alternance, France Travail et l'Apec. */
  place?: Place | null
}

/** Ajoute « alternance » au métier si l'intitulé ne le dit pas déjà. */
export function alternanceKeywords(what: string): string {
  const w = what.trim()
  return /alternan|apprenti/i.test(w) ? w : `alternance ${w}`.trim()
}

/** Adresse avec ses paramètres renseignés ; les paramètres vides sont omis. */
function withParams(base: string, params: Record<string, string | number>): string {
  const query = Object.entries(params)
    .filter(([, v]) => v !== '')
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join('&')
  return query ? `${base}?${query}` : base
}

/** Plus petit palier accepté par le site qui couvre le rayon demandé ('' si aucun rayon). */
const stepUp = (km: number, steps: number[]): number | '' => (km > 0 ? (steps.find((s) => s >= km) ?? steps.at(-1) ?? '') : '')

const FRANCE_TRAVAIL_RADIUS = [5, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100]
const INDEED_RADIUS = [5, 10, 15, 25, 35, 50, 100]
/** LinkedIn compte en miles : 5, 10, 25, 50 et 100 miles. */
const LINKEDIN_MILES: Record<number, number> = { 8: 5, 16: 10, 40: 25, 80: 50, 160: 100 }

/** Code de l'Apec : le numéro du département, sans zéro initial. Corse et outre-mer suivent d'autres codes : non transmis. */
const apecDepartment = (department: string): string => (/^\d{2}$/.test(department) ? String(Number(department)) : '')

export function jobBoardLinks({ what, where, radiusKm = 0, place = null }: JobBoardQuery): JobBoardLink[] {
  const title = what.trim()
  const keywords = alternanceKeywords(title)
  const city = where.trim()
  const km = city ? radiusKm : 0
  const toLocate = city && !place ? ' Localisez votre ville pour que le lieu soit pré-rempli.' : ''
  const linkedInKm = stepUp(km, Object.keys(LINKEDIN_MILES).map(Number))
  return [
    {
      name: 'La bonne alternance',
      url: withParams('https://labonnealternance.apprentissage.beta.gouv.fr/recherche', {
        q: title,
        ...(place && { lieu_label: place.name, latitude: place.lat, longitude: place.lon, radius: km || '' }),
      }),
      hint: `Service public : offres, et surtout entreprises qui recrutent souvent en alternance, à contacter en candidature spontanée.${toLocate}`,
    },
    {
      // E2 : contrat d'apprentissage, FS : contrat de professionnalisation.
      name: 'France Travail',
      url: withParams('https://candidat.francetravail.fr/offres/recherche', {
        motsCles: title,
        natureOffre: 'E2,FS',
        ...(place && { lieux: place.code, rayon: stepUp(km, FRANCE_TRAVAIL_RADIUS) }),
      }),
      hint: `Offres du service public de l'emploi et de ses partenaires, contrats d'apprentissage et de professionnalisation uniquement.${toLocate}`,
    },
    {
      name: 'HelloWork',
      url: withParams('https://www.hellowork.com/fr-fr/emploi/recherche.html', { k: title, l: city, ray: km || '', c: 'Alternance' }),
      hint: "Beaucoup d'offres de PME et d'ETI en région, mais aussi beaucoup d'annonces publiées par des écoles.",
    },
    {
      name: 'Indeed',
      url: withParams('https://fr.indeed.com/jobs', { q: keywords, l: city, radius: stepUp(km, INDEED_RADIUS) }),
      hint: "Agrégateur très large : pensez à remonter à l'annonce d'origine.",
    },
    {
      name: 'LinkedIn',
      url: withParams('https://www.linkedin.com/jobs/search/', {
        keywords,
        location: place ? `${place.name}, France` : city,
        distance: linkedInKm === '' ? '' : (LINKEDIN_MILES[linkedInKm] ?? ''),
      }),
      hint: 'Utile aussi pour repérer le recruteur et lui écrire.',
    },
    {
      name: 'Apec',
      url: withParams('https://www.apec.fr/candidat/recherche-emploi.html/emploi', {
        motsCles: title,
        lieux: place ? apecDepartment(place.department) : '',
        typesContrat: '20053',
      }),
      hint: `Alternances de niveau Bac+4 / Bac+5, dans tout le département.${toLocate}`,
    },
    {
      // Son moteur n'accepte plus de recherche par l'adresse : on ouvre la page des offres.
      name: 'Welcome to the Jungle',
      url: 'https://www.welcometothejungle.com/fr/jobs',
      hint: 'Startups et entreprises du numérique, avec présentation des équipes. Recherche à saisir sur place.',
    },
    {
      name: 'Google',
      url: withParams('https://www.google.com/search', { q: ['offres', keywords, city].filter(Boolean).join(' ') }),
      hint: "Vue d'ensemble, et pages carrière que les autres sites ne relaient pas.",
    },
  ]
}

/**
 * Liens pour repérer des employeurs par leurs technologies : mêmes sites, sans le filtre alternance. Une entreprise qui
 * recrute un ingénieur Zabbix utilise Zabbix : c'est une piste de candidature spontanée, même sans alternance publiée.
 * LinkedIn est écarté : hors connexion, il ignore le mot cherché (constaté en décembre 2026).
 */
export function employerLinks({ what, where, radiusKm = 0, place = null }: JobBoardQuery): JobBoardLink[] {
  const term = what.trim()
  const city = where.trim()
  const km = city ? radiusKm : 0
  return [
    {
      name: 'Apec',
      url: withParams('https://www.apec.fr/candidat/recherche-emploi.html/emploi', { motsCles: term, lieux: place ? apecDepartment(place.department) : '' }),
      hint: "Postes d'ingénieurs et de cadres, dans tout le département.",
    },
    {
      name: 'HelloWork',
      url: withParams('https://www.hellowork.com/fr-fr/emploi/recherche.html', { k: term, l: city, ray: km || '' }),
      hint: "Offres de PME et d'ESN en région. Mêle des résultats proches : vérifiez que l'annonce cite la technologie.",
    },
    {
      name: 'Indeed',
      url: withParams('https://fr.indeed.com/jobs', { q: term, l: city, radius: stepUp(km, INDEED_RADIUS) }),
      hint: "Agrégateur très large. Mêle des résultats proches : vérifiez que l'annonce cite la technologie.",
    },
    {
      name: 'France Travail',
      url: withParams('https://candidat.francetravail.fr/offres/recherche', {
        motsCles: term,
        ...(place && { lieux: place.code, rayon: stepUp(km, FRANCE_TRAVAIL_RADIUS) }),
      }),
      hint: 'Peu de résultats, mais plus ciblés sur le mot cherché.',
    },
  ]
}
