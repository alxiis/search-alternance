import { describe, expect, test } from 'vitest'
import { emptyJob } from '../lib/factories'
import type { JobOffer } from '../types'
import { filterJobs, NO_FILTERS } from './jobFilters'

const job = (title: string, description = ''): JobOffer => ({ ...emptyJob(), title, description })
const jobs = [
  job('Analyste SOC'),
  job('Assistant comptable', 'Une société de conseil, avec ses associés.'),
  job('Consultant cybersécurité'),
  job('Développeur C++'),
]
const search = (query: string) => filterJobs(jobs, [], { ...NO_FILTERS, query }).map((j) => j.title)

describe('recherche dans les offres', () => {
  test('un sigle ne ramène pas les mots qui commencent pareil', () => {
    expect(search('soc')).toEqual(['Analyste SOC'])
  })

  test('un début de mot suffit pendant la frappe', () => {
    expect(search('cyb')).toEqual(['Consultant cybersécurité'])
    expect(search('dev')).toEqual(['Développeur C++'])
  })

  test('une faute de frappe est tolérée quand rien ne correspond exactement', () => {
    expect(search('cybersecurte')).toEqual(['Consultant cybersécurité'])
    expect(search('analiste')).toEqual(['Analyste SOC'])
  })

  test('la tolérance ne s’applique pas à un mot trouvé tel quel', () => {
    expect(search('conseil')).toEqual(['Assistant comptable'])
  })

  test('tous les mots doivent être présents', () => {
    expect(search('analyste comptable')).toEqual([])
  })

  test('un mot sans rapport ne donne rien', () => {
    expect(search('boulangerie')).toEqual([])
  })

  test('C++ se cherche tel quel', () => {
    expect(search('c++')).toEqual(['Développeur C++'])
  })
})

describe('raccourcis de la page Offres', () => {
  const list: JobOffer[] = [
    { ...job('à analyser'), status: 'to_analyze' },
    { ...job('prête'), status: 'prepared' },
    { ...job('entretien'), status: 'second_interview' },
    { ...job('refus'), status: 'rejected' },
  ]
  const focus = (f: 'todo' | 'interview' | 'analyze' | '') => filterJobs(list, [], { ...NO_FILTERS, focus: f }).map((j) => j.title)

  test('chaque raccourci garde les offres de son étape', () => {
    expect(focus('')).toHaveLength(4)
    expect(focus('todo')).toEqual(['prête'])
    expect(focus('interview')).toEqual(['entretien'])
    expect(focus('analyze')).toEqual(['à analyser'])
  })
})
