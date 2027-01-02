import { describe, expect, test } from 'vitest'
import { emptyCompany, emptyJob } from '../lib/factories'
import type { Company, JobOffer } from '../types'
import { isHandled } from './companies'

const company = (patch: Partial<Company> = {}): Company => ({ ...emptyCompany('Nébula'), id: 'c', ...patch })
const offer = (patch: Partial<JobOffer>): JobOffer => ({ ...emptyJob(), companyId: 'c', ...patch })

describe('entreprise déjà traitée', () => {
  test.each(['none', 'to_contact'] as const)('sans offre, « %s » reste à traiter', (prospectStatus) => {
    expect(isHandled(company({ prospectStatus }), [])).toBe(false)
  })

  test.each(['contacted', 'followup', 'in_discussion', 'closed'] as const)('« %s » est déjà traitée', (prospectStatus) => {
    expect(isHandled(company({ prospectStatus }), [])).toBe(true)
  })

  test.each(['prepared', 'applied', 'followup', 'interview', 'second_interview', 'rejected', 'accepted'] as const)('une offre « %s » suffit', (status) => {
    expect(isHandled(company(), [offer({ status })])).toBe(true)
  })

  test.each(['to_analyze', 'to_apply'] as const)('une autre offre « %s » la garde à traiter', (status) => {
    expect(isHandled(company({ prospectStatus: 'contacted' }), [offer({ status: 'applied' }), offer({ status })])).toBe(false)
  })

  test('une offre en attente mais expirée ne la retient pas', () => {
    expect(isHandled(company({ prospectStatus: 'contacted' }), [offer({ status: 'to_apply', expiresAt: '2020-01-01' })])).toBe(true)
  })

  test('une offre seulement archivée ne vaut pas candidature', () => {
    expect(isHandled(company(), [offer({ status: 'archived' })])).toBe(false)
  })

  test('les offres des autres entreprises ne comptent pas', () => {
    expect(isHandled(company(), [offer({ companyId: 'autre', status: 'applied' })])).toBe(false)
  })
})
