// @vitest-environment jsdom
import { act } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, test, vi } from 'vitest'
import { emptyCompany, emptyJob, emptyProfile, emptySettings } from '../lib/factories'
import { render } from '../test/render'
import type { AppData, JobOffer } from '../types'
import { addDays, today } from '../utils/dates'
import { DashboardPage } from './DashboardPage'

const now = today()
const base = emptyJob()
const offer = (id: string, patch: Partial<JobOffer>): JobOffer => ({ ...base, id, companyId: 'c', title: id, ...patch })
const followUp = (id: string, days: number) => offer(id, { status: 'applied', application: { ...base.application, followUpDate: addDays(now, days) } })
const state: { data: AppData } = { data: { profile: emptyProfile(), criteria: [], companies: [], jobs: [], settings: emptySettings(), files: [] } }
const updateJob = vi.fn(async () => undefined)
const setJobStatus = vi.fn(async () => undefined)
const writeFollowUp = vi.fn()

vi.mock('../hooks/useStore', () => ({ useStore: () => ({ data: state.data, updateJob, setJobStatus, loadDemo: async () => undefined }) }))
vi.mock('../hooks/useToast', () => ({ useToast: () => ({ notify: () => undefined }) }))
vi.mock('../hooks/useUi', () => ({ useUi: () => ({ openJob: () => undefined, writeFollowUp }) }))

const show = async (jobs: JobOffer[], profileReady = true) => {
  state.data = { ...state.data, jobs, companies: [{ ...emptyCompany('Nébula Systèmes'), id: 'c' }], profile: { ...emptyProfile(), firstName: profileReady ? 'Test' : '' } }
  return (await render(<MemoryRouter><DashboardPage /></MemoryRouter>)).container
}
const todayBlock = (c: HTMLElement) => c.querySelector('[data-today]')
const button = (root: Element | null, text: string) => [...(root?.querySelectorAll('button') ?? [])].find((b) => b.textContent?.includes(text))

afterEach(() => { document.body.innerHTML = ''; vi.clearAllMocks() })

test('le titre annonce le travail du jour et les entretiens à venir', async () => {
  const c = await show([
    followUp('Relance due', -1),
    offer('Prête', { status: 'prepared' }),
    offer('Entretien', { status: 'interview', application: { ...base.application, interviewDate: addDays(now, 4) } }),
  ])
  expect(c.querySelector('h1')?.textContent).toBe('Deux actions aujourd’hui, un entretien à venir')
})

test('une relance se note faite depuis l’accueil', async () => {
  const c = await show([followUp('Relance due', -1)])
  await act(async () => button(todayBlock(c), 'Écrire la relance')?.click())
  expect(writeFollowUp).toHaveBeenCalledWith('Relance due')
  await act(async () => button(todayBlock(c), 'Relance faite')?.click())
  expect(updateJob).toHaveBeenCalledWith('Relance due', expect.objectContaining({ application: expect.objectContaining({ followUpDate: addDays(now, 7) }) }))
})

test('une candidature prête se note envoyée depuis l’accueil', async () => {
  const c = await show([offer('Prête', { status: 'prepared' })])
  await act(async () => button(todayBlock(c), 'Candidature envoyée')?.click())
  expect(setJobStatus).toHaveBeenCalledWith('Prête', 'applied')
})

test('au-delà de quatre actions, les autres restent accessibles', async () => {
  const c = await show([1, 2, 3, 4, 5, 6].map((i) => followUp(`Relance ${i}`, -i)))
  const items = () => todayBlock(c)?.querySelectorAll('li').length
  expect(items()).toBe(4)
  await act(async () => button(todayBlock(c), '2 autres')?.click())
  expect(items()).toBe(6)
})

test('une échéance au-delà de la semaine figure dans « Plus tard »', async () => {
  const c = await show([followUp('Lointaine', 12)])
  const later = [...c.querySelectorAll('section')].find((s) => s.querySelector('h2')?.textContent === 'Plus tard')
  expect(later?.textContent).toContain('Lointaine')
})

test('au premier lancement, l’accueil guide au lieu d’annoncer une semaine vide', async () => {
  const c = await show([], false)
  expect(c.textContent).toContain('Pour démarrer')
  expect(todayBlock(c)).toBeNull()
})
