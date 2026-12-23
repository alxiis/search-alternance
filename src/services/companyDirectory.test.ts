import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { communesWithin, resolvePlace, searchCommunes, searchDirectory, type DirectoryQuery } from './companyDirectory'

const commune = (nom: string, code: string, lon: number, lat: number, extra = {}) => ({
  nom, code, centre: { type: 'Point', coordinates: [lon, lat] }, codeDepartement: code.slice(0, 2), codesPostaux: ['31770'], ...extra,
})
const FRANCE = [
  commune('Colomiers', '31149', 1.3364, 43.6112),
  commune('Toulouse', '31555', 1.4328, 43.6007),
  commune("L'Isle-Jourdain", '32160', 1.0769, 43.6135),
  commune('Paris', '75056', 2.3522, 48.8566),
]
let calls: URL[] = []
let reply: (url: URL) => unknown = () => []

beforeEach(() => {
  calls = []
  vi.stubGlobal('fetch', async (input: string) => {
    const url = new URL(input)
    calls.push(url)
    return new Response(JSON.stringify(reply(url)), { status: 200 })
  })
})
afterEach(() => { vi.unstubAllGlobals() })

const query = (zone: DirectoryQuery['zone'], naf = ['62.02A']): DirectoryQuery => ({ naf, text: '', zone, sizeCodes: [], page: 1 })
const company = (patch: object) => ({ siren: '1', nom_complet: 'EXEMPLE', activite_principale: '62.02A', siege: {}, ...patch })

describe('recherche d’une commune', () => {
  test('le code postal et le département saisis avec la ville la précisent', async () => {
    await searchCommunes('Colomiers 31770')
    await searchCommunes('Saint-Denis (93)')
    expect(Object.fromEntries(calls[0]!.searchParams)).toMatchObject({ nom: 'Colomiers', codePostal: '31770' })
    expect(Object.fromEntries(calls[1]!.searchParams)).toMatchObject({ nom: 'Saint-Denis', codeDepartement: '93' })
  })
  test('le nom exact passe avant une commune plus peuplée dont le nom commence pareil', async () => {
    reply = () => [commune('Balmaville', '31000', 1, 43), commune('Balma', '31044', 1.49, 43.61)]
    expect((await searchCommunes('balma'))[0]?.code).toBe('31044')
  })
  test('resolvePlace retient la ville saisie, pour savoir quand la chercher à nouveau', async () => {
    reply = () => [FRANCE[0]]
    expect(await resolvePlace('Colomiers')).toEqual({ query: 'colomiers', code: '31149', name: 'Colomiers', department: '31', postalCode: '31770', lat: 43.6112, lon: 1.3364 })
    reply = () => []
    expect(await resolvePlace('Nulle-Part')).toBeNull()
  })
})

describe('zone de prospection', () => {
  test('le rayon retient les communes des départements voisins, et la liste n’est téléchargée qu’une fois', async () => {
    reply = () => FRANCE
    const center = { lat: 43.6112, lon: 1.3364 }
    expect((await communesWithin(center, 40)).sort()).toEqual(['31149', '31555', '32160'])
    expect(await communesWithin(center, 5)).toEqual(['31149'])
    expect(calls).toHaveLength(1)
  })
  test('Paris, Lyon et Marseille sont cherchées par arrondissement, seul découpage connu du registre', async () => {
    reply = () => ({ results: [], total_results: 0 })
    await searchDirectory(query({ kind: 'communes', codes: ['75056', '92050'] }))
    const codes = calls[0]!.searchParams.get('code_commune')!.split(',')
    expect(codes).toHaveLength(21)
    expect(codes).toEqual(expect.arrayContaining(['75101', '75120', '92050']))
    expect(codes).not.toContain('75056')
  })
})

test('un employeur déclaré organisme de formation n’est pas une école ; son activité ou son nom en décide', async () => {
  reply = () => ({
    results: [
      company({ siren: '1', nom_complet: 'ORANGE', complements: { est_organisme_formation: true } }),
      company({ siren: '2', nom_complet: 'APPRENDRE PLUS', activite_principale: '85.59A' }),
      company({ siren: '3', nom_complet: 'STUDI' }),
    ],
    total_results: 3,
  })
  const page = await searchDirectory(query({ kind: 'department', code: '31' }))
  expect(page.companies.map((c) => c.isSchool)).toEqual([false, true, true])
})
