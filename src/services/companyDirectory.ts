import { SIZE_LABELS } from '../data/sectors'
import type { Place } from '../types'
import { looksLikeSchool } from '../utils/schools'
import { normalizeText } from '../utils/text'

/**
 * Accès aux deux API publiques de l'État utilisées par la prospection et par les liens vers les sites d'emploi.
 * Les appels partent uniquement quand l'utilisateur clique, et n'envoient que ses critères (ville, secteur, taille).
 * - API Géo (geo.api.gouv.fr) : retrouver une commune, son code INSEE et son centre ; lister les communes d'un rayon.
 * - API Recherche d'entreprises (recherche-entreprises.api.gouv.fr) : registre officiel, sans clé d'accès.
 */
const GEO_URL = 'https://geo.api.gouv.fr/communes'
const COMPANIES_URL = 'https://recherche-entreprises.api.gouv.fr/search'
export const DIRECTORY_PAGE_SIZE = 25

export interface Commune {
  code: string
  name: string
  department: string
  postalCodes: string[]
  /** Centre de la commune, pour estimer les distances. */
  lat: number | null
  lon: number | null
}

export interface DirectoryLeader {
  name: string
  role: string
}

export interface DirectoryCompany {
  siren: string
  name: string
  naf: string
  /** Code de tranche d'effectif INSEE, '' si inconnu. */
  sizeCode: string
  size: string
  /** Commune de l'établissement situé dans la zone cherchée (ou du siège). */
  city: string
  address: string
  /** Vrai si l'établissement trouvé dans la zone n'est pas le siège. */
  isBranch: boolean
  headOfficeCity: string
  lat: number | null
  lon: number | null
  leaders: DirectoryLeader[]
  /** École ou organisme de formation, d'après son activité principale ou son nom. */
  isSchool: boolean
}

export interface DirectoryQuery {
  naf: string[]
  /** Texte libre : nom d'entreprise ou mot-clé. */
  text: string
  /** Communes (codes INSEE) : une seule, ou toutes celles d'un rayon (`communesWithin`). */
  zone: { kind: 'communes'; codes: string[] } | { kind: 'department'; code: string }
  sizeCodes: string[]
  page: number
}

export interface DirectoryPage {
  companies: DirectoryCompany[]
  total: number
  page: number
  totalPages: number
}

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '')
const num = (v: unknown): number | null => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() ? Number(v) : NaN
  return Number.isFinite(n) ? n : null
}

async function getJson(url: string, signal?: AbortSignal): Promise<unknown> {
  let response: Response
  try {
    response = await fetch(url, { signal, headers: { Accept: 'application/json' } })
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') throw e
    throw new Error('Service injoignable. Vérifiez votre connexion, puis réessayez.')
  }
  if (response.status === 429) throw new Error('Trop de recherches en peu de temps : patientez quelques secondes, puis réessayez.')
  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null)
    const detail = isObj(body) ? str(body.erreur) || str(body.message) : ''
    throw new Error(detail || `Le service a répondu par une erreur (${response.status}).`)
  }
  return response.json()
}

/** « Colomiers 31770 », « Saint-Denis (93) », « Toulouse, France » : le nom, et ce qui le précise. */
function parseCity(value: string): { name: string; postalCode: string; department: string } {
  return {
    name: value.replace(/[,(].*$/, '').replace(/\b(\d{5}|\d{2,3}|2[ab])\b/gi, ' ').replace(/\s+/g, ' ').trim(),
    postalCode: /\b\d{5}\b/.exec(value)?.[0] ?? '',
    department: /\b(\d{2,3}|2[ab])\b/i.exec(value)?.[0].toUpperCase() ?? '',
  }
}

/** Communes dont le nom commence comme la ville saisie : le nom exact d'abord, puis les plus peuplées. */
export async function searchCommunes(city: string, signal?: AbortSignal): Promise<Commune[]> {
  const { name, postalCode, department } = parseCity(city)
  if (name.length < 2) return []
  const params = new URLSearchParams({ nom: name, fields: 'code,nom,centre,codeDepartement,codesPostaux', boost: 'population', limit: '6' })
  if (postalCode) params.set('codePostal', postalCode)
  else if (department) params.set('codeDepartement', department)
  const data = await getJson(`${GEO_URL}?${params.toString()}`, signal)
  if (!Array.isArray(data)) return []
  const exact = (c: Commune) => Number(normalizeText(c.name) === normalizeText(name))
  return data.filter(isObj).map((c) => {
    const coordinates = isObj(c.centre) && Array.isArray(c.centre.coordinates) ? c.centre.coordinates : []
    return {
      code: str(c.code),
      name: str(c.nom),
      department: str(c.codeDepartement),
      postalCodes: Array.isArray(c.codesPostaux) ? c.codesPostaux.map(str).filter(Boolean) : [],
      lon: num(coordinates[0]),
      lat: num(coordinates[1]),
    }
  }).filter((c) => c.code && c.name).sort((a, b) => exact(b) - exact(a))
}

/** Commune correspondant à la ville saisie, prête à être mémorisée dans les réglages ; null si elle est introuvable. */
export async function resolvePlace(city: string): Promise<Place | null> {
  const found = (await searchCommunes(city)).find((c) => c.lat !== null && c.lon !== null)
  if (!found || found.lat === null || found.lon === null) return null
  return {
    query: normalizeText(city), code: found.code, name: found.name, department: found.department,
    postalCode: found.postalCodes[0] ?? '', lat: found.lat, lon: found.lon,
  }
}

/** Au-delà, la liste des communes ne tient plus dans une adresse que le registre accepte. */
export const MAX_RADIUS_KM = 50

let communeCenters: Promise<Array<{ code: string; lat: number; lon: number }>> | null = null

/** Centre de toutes les communes de France (environ 0,9 Mo compressé), téléchargé une fois par visite. */
function loadCommuneCenters(): Promise<Array<{ code: string; lat: number; lon: number }>> {
  communeCenters ??= getJson(`${GEO_URL}?fields=code,centre&format=json`)
    .then((data) =>
      (Array.isArray(data) ? data : []).filter(isObj).flatMap((c) => {
        const [lon, lat] = isObj(c.centre) && Array.isArray(c.centre.coordinates) ? c.centre.coordinates.map(num) : []
        return typeof lat === 'number' && typeof lon === 'number' ? [{ code: str(c.code), lat, lon }] : []
      }),
    )
    .catch((e: unknown) => {
      communeCenters = null
      throw e
    })
  return communeCenters
}

/**
 * Codes des communes dont le centre est à moins de `km` kilomètres, tous départements confondus.
 * Le registre a sa propre recherche par rayon, mais elle ignore le filtre de taille : on lui passe donc la liste.
 */
export async function communesWithin(center: { lat: number; lon: number }, km: number): Promise<string[]> {
  return (await loadCommuneCenters()).filter((c) => distanceKm(center, c) <= km).map((c) => c.code)
}

const range = (first: number, last: number): string[] => Array.from({ length: last - first + 1 }, (_, i) => String(first + i))

/** Le registre ne connaît Paris, Lyon et Marseille que par arrondissement : leur code de commune ne renvoie rien. */
const DISTRICTS: Record<string, string[]> = {
  '75056': range(75101, 75120),
  '69123': range(69381, 69389),
  '13055': range(13201, 13216),
}

const titleCase = (s: string): string => s.toLowerCase().replace(/(^|[\s'’-])(\p{L})/gu, (_m, sep: string, letter: string) => sep + letter.toUpperCase())

/** Dirigeants personnes physiques, hors commissaires aux comptes : les interlocuteurs utiles d'une petite structure. */
function leadersOf(raw: unknown): DirectoryLeader[] {
  if (!Array.isArray(raw)) return []
  const leaders: DirectoryLeader[] = []
  for (const d of raw) {
    if (!isObj(d) || str(d.type_dirigeant) !== 'personne physique') continue
    const role = str(d.qualite)
    if (/commissaire/i.test(role)) continue
    // Le registre liste tous les prénoms d'état civil : on ne garde que le premier, celui d'usage.
    const firstName = str(d.prenoms).split(/[\s,]+/)[0] ?? ''
    const name = titleCase(`${firstName} ${str(d.nom)}`.trim())
    if (name && !leaders.some((l) => l.name === name)) leaders.push({ name, role })
  }
  return leaders.slice(0, 3)
}

function toCompany(raw: Obj): DirectoryCompany | null {
  const siren = str(raw.siren)
  const name = str(raw.nom_complet) || str(raw.nom_raison_sociale)
  if (!siren || !name) return null
  const seat = isObj(raw.siege) ? raw.siege : {}
  const matches = Array.isArray(raw.matching_etablissements) ? raw.matching_etablissements.filter(isObj) : []
  const place = matches[0] ?? seat
  const naf = str(raw.activite_principale)
  const sizeCode = str(raw.tranche_effectif_salarie)
  return {
    siren,
    name: titleCase(name),
    naf,
    sizeCode,
    size: SIZE_LABELS[sizeCode] ?? '',
    city: titleCase(str(place.libelle_commune)),
    address: str(place.adresse),
    isBranch: place !== seat && place.est_siege !== true,
    headOfficeCity: titleCase(str(seat.libelle_commune)),
    lat: num(place.latitude),
    lon: num(place.longitude),
    leaders: leadersOf(raw.dirigeants),
    // Pas l'indicateur « organisme de formation » du registre : Orange ou BNP Paribas l'ont aussi, pour leurs formations internes.
    isSchool: naf.startsWith('85.') || looksLikeSchool(name),
  }
}

export async function searchDirectory(query: DirectoryQuery, signal?: AbortSignal): Promise<DirectoryPage> {
  const params = new URLSearchParams({
    etat_administratif: 'A',
    per_page: String(DIRECTORY_PAGE_SIZE),
    page: String(query.page),
  })
  if (query.text.trim()) params.set('q', query.text.trim())
  if (query.naf.length) params.set('activite_principale', query.naf.join(','))
  if (query.sizeCodes.length) params.set('tranche_effectif_salarie', query.sizeCodes.join(','))
  if (query.zone.kind === 'department') params.set('departement', query.zone.code)
  else params.set('code_commune', query.zone.codes.flatMap((c) => DISTRICTS[c] ?? [c]).join(','))

  const data = await getJson(`${COMPANIES_URL}?${params.toString()}`, signal)
  if (!isObj(data)) throw new Error('Réponse inattendue du registre des entreprises.')
  const results = Array.isArray(data.results) ? data.results.filter(isObj) : []
  return {
    companies: results.map(toCompany).filter((c): c is DirectoryCompany => c !== null),
    total: num(data.total_results) ?? 0,
    page: num(data.page) ?? query.page,
    totalPages: num(data.total_pages) ?? 1,
  }
}

/** Distance à vol d'oiseau, en kilomètres (formule de haversine). */
export function distanceKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const rad = (deg: number) => (deg * Math.PI) / 180
  const dLat = rad(b.lat - a.lat)
  const dLon = rad(b.lon - a.lon)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2
  return 6371 * 2 * Math.asin(Math.sqrt(h))
}

export const directoryPageUrl = (siren: string): string => `https://annuaire-entreprises.data.gouv.fr/entreprise/${encodeURIComponent(siren)}`
