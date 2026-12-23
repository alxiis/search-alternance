import { describe, expect, test } from 'vitest'
import type { Place } from '../types'
import { employerLinks, jobBoardLinks, type JobBoardQuery } from './jobBoards'

const COLOMIERS: Place = { query: 'colomiers', code: '31149', name: 'Colomiers', department: '31', postalCode: '31770', lat: 43.6112, lon: 1.3364 }
const link = (name: string, query: Partial<JobBoardQuery> = {}) => {
  const found = jobBoardLinks({ what: 'Administrateur systèmes', where: 'Colomiers', radiusKm: 40, place: COLOMIERS, ...query }).find((b) => b.name === name)
  if (!found) throw new Error(`${name} absent`)
  const params: Record<string, string | undefined> = Object.fromEntries(new URL(found.url).searchParams)
  return { ...found, params }
}

describe('commune localisée', () => {
  test('La bonne alternance reçoit le métier et les coordonnées', () => {
    expect(link('La bonne alternance').params).toEqual({
      q: 'Administrateur systèmes', lieu_label: 'Colomiers', latitude: '43.6112', longitude: '1.3364', radius: '40',
    })
  })
  test('France Travail reçoit la commune, le rayon et le filtre alternance', () => {
    expect(link('France Travail').params).toEqual({ motsCles: 'Administrateur systèmes', natureOffre: 'E2,FS', lieux: '31149', rayon: '40' })
  })
  test('France Travail n’accepte que des dizaines de kilomètres : on arrondit au-dessus', () => {
    expect(link('France Travail', { radiusKm: 35 }).params.rayon).toBe('40')
    expect(link('France Travail', { radiusKm: 250 }).params.rayon).toBe('100')
  })
  test('l’Apec reçoit le département sans zéro initial', () => {
    expect(link('Apec').params).toMatchObject({ lieux: '31', typesContrat: '20053' })
    expect(link('Apec', { place: { ...COLOMIERS, department: '09' } }).params.lieux).toBe('9')
  })
  test('l’Apec n’a pas de code connu pour la Corse et l’outre-mer : pas de lieu plutôt qu’un lieu faux', () => {
    expect(link('Apec', { place: { ...COLOMIERS, department: '2A' } }).params.lieux).toBeUndefined()
    expect(link('Apec', { place: { ...COLOMIERS, department: '974' } }).params.lieux).toBeUndefined()
  })
})

test('sans commune localisée, aucun code n’est inventé', () => {
  const place = null
  expect(link('France Travail', { place }).params).toEqual({ motsCles: 'Administrateur systèmes', natureOffre: 'E2,FS' })
  expect(link('La bonne alternance', { place }).params).toEqual({ q: 'Administrateur systèmes' })
  expect(link('Apec', { place }).params.lieux).toBeUndefined()
})

test('HelloWork, Indeed et LinkedIn reçoivent la ville et le rayon dans leur unité', () => {
  expect(link('HelloWork', { place: null }).params).toEqual({ k: 'Administrateur systèmes', l: 'Colomiers', ray: '40', c: 'Alternance' })
  expect(link('Indeed', { place: null }).params).toEqual({ q: 'alternance Administrateur systèmes', l: 'Colomiers', radius: '50' })
  // LinkedIn compte en miles : 25 miles = 40 km.
  expect(link('LinkedIn', { place: null }).params).toEqual({ keywords: 'alternance Administrateur systèmes', location: 'Colomiers', distance: '25' })
})

test('sans ville ni rayon, aucun paramètre de lieu n’est envoyé', () => {
  for (const name of ['HelloWork', 'Indeed', 'LinkedIn', 'France Travail', 'La bonne alternance']) {
    const { params } = link(name, { where: '', place: null })
    expect(Object.keys(params).filter((k) => /^(l|ray|radius|rayon|distance|location|lieux|lieu_label)$/.test(k))).toEqual([])
  }
  expect(link('HelloWork', { radiusKm: 0 }).params.ray).toBeUndefined()
})

describe('repérer des employeurs par leurs technologies', () => {
  const employer = (name: string, query: Partial<JobBoardQuery> = {}) => {
    const found = employerLinks({ what: 'Zabbix', where: 'Colomiers', radiusKm: 40, place: COLOMIERS, ...query }).find((b) => b.name === name)
    if (!found) throw new Error(`${name} absent`)
    return Object.fromEntries(new URL(found.url).searchParams)
  }
  test('la technologie est cherchée dans la zone, tous contrats confondus', () => {
    expect(employer('Apec')).toEqual({ motsCles: 'Zabbix', lieux: '31' })
    expect(employer('HelloWork')).toEqual({ k: 'Zabbix', l: 'Colomiers', ray: '40' })
    expect(employer('Indeed')).toEqual({ q: 'Zabbix', l: 'Colomiers', radius: '50' })
    expect(employer('France Travail')).toEqual({ motsCles: 'Zabbix', lieux: '31149', rayon: '40' })
  })
  test('LinkedIn n’est pas proposé : il ignore la technologie demandée', () => {
    expect(employerLinks({ what: 'Zabbix', where: 'Colomiers' }).map((b) => b.name)).toEqual(['Apec', 'HelloWork', 'Indeed', 'France Travail'])
  })
  test('sans commune localisée, aucun code n’est inventé', () => {
    expect(employer('Apec', { place: null })).toEqual({ motsCles: 'Zabbix' })
    expect(employer('France Travail', { place: null })).toEqual({ motsCles: 'Zabbix' })
  })
})
