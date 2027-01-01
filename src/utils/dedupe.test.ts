import { describe, expect, test } from 'vitest'
import { emptyCompany, emptyJob } from '../lib/factories'
import type { JobOffer } from '../types'
import { findDuplicateJob, titleKey } from './dedupe'
import { cleanUrl } from './url'

const company = emptyCompany('Nébula')
const job = (patch: Partial<JobOffer>): JobOffer => ({ ...emptyJob(), companyId: company.id, ...patch })
const find = (candidate: { url?: string; title: string; location?: string }, existing: JobOffer) =>
  findDuplicateJob({ url: '', location: '', companyName: 'Nébula', ...candidate }, [existing], [company])

describe('titleKey', () => {
  test('« et » et « & » donnent le même intitulé', () => {
    expect(titleKey('Technicien systèmes & réseaux')).toBe(titleKey('Technicien Systèmes et Réseaux'))
  })

  test('la mention de l’alternance ne change pas le métier, où qu’elle soit placée', () => {
    const key = titleKey('Analyste SOC')
    for (const t of ['Alternance - Analyste SOC', 'Analyste SOC en alternance (H/F)', 'Alternant(e) Analyste SOC', 'Analyste SOC - Apprentissage']) {
      expect(titleKey(t)).toBe(key)
    }
  })

  test('un intitulé réduit à « Alternance » garde une clé', () => {
    expect(titleKey('Alternance')).not.toBe('')
  })
})

describe('cleanUrl', () => {
  test('toutes les adresses d’une même offre LinkedIn sont identiques', () => {
    const urls = [
      'https://www.linkedin.com/jobs/view/4012345678/',
      'https://fr.linkedin.com/jobs/view/analyste-soc-at-nebula-4012345678?position=3&pageNum=0',
      'https://www.linkedin.com/jobs/view/4012345678/?eBP=abc&refId=x',
      'https://www.linkedin.com/jobs/search/?currentJobId=4012345678&keywords=soc',
    ]
    expect(new Set(urls.map(cleanUrl)).size).toBe(1)
  })

  test('deux offres LinkedIn différentes restent différentes', () => {
    expect(cleanUrl('https://www.linkedin.com/jobs/view/1111111111')).not.toBe(cleanUrl('https://www.linkedin.com/jobs/view/2222222222'))
  })

  test('une offre Indeed est reconnue par son identifiant', () => {
    expect(cleanUrl('https://fr.indeed.com/viewjob?jk=abc123&tk=1&from=serp&advn=9')).toBe(cleanUrl('https://fr.indeed.com/jobs?q=soc&vjk=abc123'))
  })
})

describe('findDuplicateJob', () => {
  test('même entreprise et même métier écrits autrement : doublon', () => {
    expect(find({ title: 'Analyste SOC en alternance', location: 'Toulouse (31)' }, job({ title: 'Alternance - Analyste SOC', location: 'Toulouse' }))).not.toBeNull()
  })

  test('lieu inconnu et deux annonces distinctes du même site : pas un doublon', () => {
    const existing = job({ title: 'Analyste SOC', location: 'Paris', url: 'https://nebula.example/offres/1' })
    expect(find({ title: 'Analyste SOC', url: 'https://nebula.example/offres/2' }, existing)).toBeNull()
  })

  test('lieu inconnu mais annonce vue sur un autre site : doublon', () => {
    const existing = job({ title: 'Analyste SOC', location: 'Paris', url: 'https://nebula.example/offres/1' })
    expect(find({ title: 'Analyste SOC', url: 'https://www.hellowork.com/fr-fr/emplois/2.html' }, existing)).not.toBeNull()
  })
})
