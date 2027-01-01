import { describe, expect, test } from 'vitest'
import { ALL_PROSPECT_STATUSES, ALL_STATUSES } from '../data/constants'
import { emptyCompany, emptyCriteria, emptyJob, emptyProfile, emptySettings } from '../lib/factories'
import { parseBackup } from './backup'

const backup = (patch: object) =>
  JSON.stringify({
    format: 'suivi-alternance-backup', version: 1, exportedAt: '', files: [],
    profile: emptyProfile(), settings: emptySettings(), criteria: [], companies: [], jobs: [], ...patch,
  })

describe('parseBackup', () => {
  test('un statut inconnu revient à une valeur affichable', () => {
    const data = parseBackup(backup({
      jobs: [{ ...emptyJob(), title: 'Offre', status: 'en_attente' }],
      companies: [{ ...emptyCompany('Nébula'), prospectStatus: 'inconnu' }],
    }))
    expect(ALL_STATUSES).toContain(data.jobs[0]?.status)
    expect(ALL_PROSPECT_STATUSES).toContain(data.companies[0]?.prospectStatus)
  })

  test('un champ du mauvais type prend sa valeur par défaut sans perdre les autres', () => {
    const data = parseBackup(backup({
      jobs: [{ ...emptyJob(), title: 'Offre', skills: null, notes: 12, description: 'à garder' }],
      criteria: [{ ...emptyCriteria('Cyber'), keywords: 'SOC', city: 'Colomiers' }],
      profile: { ...emptyProfile(), firstName: 'Camille', skills: null },
    }))
    expect(data.jobs[0]).toMatchObject({ title: 'Offre', skills: [], notes: '', description: 'à garder' })
    expect(data.criteria[0]).toMatchObject({ keywords: [], city: 'Colomiers' })
    expect(data.profile).toMatchObject({ firstName: 'Camille', skills: [] })
  })

  test('une analyse incomplète reste affichable', () => {
    const data = parseBackup(backup({ jobs: [{ ...emptyJob(), analysis: { compatibilityScore: 80 } }] }))
    expect(data.jobs[0]?.analysis).toMatchObject({ compatibilityScore: 80, strengths: [], companyInsights: { activities: '' } })
  })

  test('une offre valide est relue à l’identique', () => {
    const job = { ...emptyJob('https://nebula.example/1'), title: 'Offre', status: 'applied', publishedAt: '2026-12-01', compatibilityScore: 72 }
    expect(parseBackup(backup({ jobs: [job] })).jobs[0]).toEqual(job)
  })
})
