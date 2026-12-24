// @vitest-environment jsdom
import { act } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { emptyCompany, emptyJob, emptyProfile, emptySettings } from '../lib/factories'
import { render } from '../test/render'
import type { AppData, JobOffer } from '../types'
import { addDays, today } from '../utils/dates'

const now = today()
const base = emptyJob()
const offer = (id: string, patch: Partial<JobOffer>): JobOffer => ({ ...base, id, companyId: 'c', title: id, ...patch })
const data: AppData = {
  profile: emptyProfile(),
  criteria: [],
  companies: [{ ...emptyCompany('Nébula Systèmes'), id: 'c' }],
  jobs: [
    offer('Offre repérée', { status: 'to_analyze' }),
    offer('Offre en retard', { status: 'applied', application: { ...base.application, followUpDate: addDays(now, -1) } }),
    offer('Offre en entretien', { status: 'interview', application: { ...base.application, interviewDate: addDays(now, 4) } }),
  ],
  settings: emptySettings(),
  files: [],
}
const updateJob = vi.fn(async () => undefined)
const openJob = vi.fn()

vi.mock('../hooks/useStore', () => ({ useStore: () => ({ data, updateJob, setJobStatus: async () => undefined }) }))
vi.mock('../hooks/useToast', () => ({ useToast: () => ({ notify: () => undefined }) }))
vi.mock('../hooks/useUi', () => ({ useUi: () => ({ openJob }) }))

const setWidth = (wide: boolean) => {
  window.matchMedia = ((query: string) => ({ matches: wide, media: query, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia
}
const show = async () => {
  const { JobsPage } = await import('./JobsPage')
  return (await render(<MemoryRouter><JobsPage /></MemoryRouter>)).container
}
const rows = (c: HTMLElement) => [...c.querySelectorAll<HTMLButtonElement>('tbody th button')]
const panel = (c: HTMLElement) => c.querySelector('aside')
const click = (el: Element | undefined | null) => act(async () => (el as HTMLElement).click())

beforeEach(() => setWidth(true))
afterEach(() => { document.body.innerHTML = ''; vi.clearAllMocks() })

test('l’offre la plus pressante est en tête et déjà détaillée', async () => {
  const c = await show()
  expect(rows(c).map((b) => b.textContent)).toEqual(['Offre en retard', 'Offre en entretien', 'Offre repérée'])
  expect(panel(c)?.querySelector('h2')?.textContent).toBe('Offre en retard')
})

test('sur grand écran, choisir une ligne change le détail sans ouvrir de fenêtre', async () => {
  const c = await show()
  await click(rows(c)[2])
  expect(panel(c)?.querySelector('h2')?.textContent).toBe('Offre repérée')
  expect(openJob).not.toHaveBeenCalled()
})

test('sur écran étroit, sans détail à côté, choisir une ligne ouvre la fiche', async () => {
  setWidth(false)
  const c = await show()
  expect(panel(c)).toBeNull()
  await click(rows(c)[2])
  expect(openJob).toHaveBeenCalledWith('Offre repérée')
})

test('les flèches du clavier passent d’une offre à l’autre', async () => {
  const c = await show()
  rows(c)[0]?.focus()
  await act(async () => { document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })) })
  expect(panel(c)?.querySelector('h2')?.textContent).toBe('Offre en entretien')
  expect(document.activeElement?.textContent).toBe('Offre en entretien')
})

test('un raccourci filtre la liste, et le détail suit la première offre restante', async () => {
  const c = await show()
  await click([...c.querySelectorAll('button')].find((b) => b.textContent?.includes('En entretien')))
  expect(rows(c).map((b) => b.textContent)).toEqual(['Offre en entretien'])
  expect(panel(c)?.querySelector('h2')?.textContent).toBe('Offre en entretien')
})

test('« Relance faite » programme la relance suivante', async () => {
  const c = await show()
  await click([...(panel(c)?.querySelectorAll('button') ?? [])].find((b) => b.textContent?.includes('Relance faite')))
  expect(updateJob).toHaveBeenCalledWith('Offre en retard', expect.objectContaining({
    application: expect.objectContaining({ lastContactAt: now, followUpDate: addDays(now, 7) }),
  }))
})
