// @vitest-environment jsdom
import { act } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { emptyCompany, emptyJob, emptyProfile, emptySettings } from '../lib/factories'
import { MAX_PROMPT_CHARS } from '../prompts/companyCvs'
import { render } from '../test/render'
import type { AppData, Company } from '../types'
import { CompaniesPage } from './CompaniesPage'

const company = (name: string, patch: Partial<Company> = {}): Company => ({ ...emptyCompany(name), id: name, ...patch })
const BASE = [company('Aéroweb', { prospectStatus: 'contacted' }), company('DataGaronne'), company('Nébula', { prospectStatus: 'to_contact' })]

const state: { data: AppData } = { data: { profile: emptyProfile(), criteria: [], companies: [], jobs: [], settings: emptySettings(), files: [] } }
const notify = vi.fn()
const showPrompt = vi.fn()
const writeText = vi.fn(async (_text: string) => undefined)

vi.mock('../hooks/useStore', () => ({ useStore: () => ({ data: state.data, saveCompany: async () => undefined, setProspectStatus: async () => undefined }) }))
vi.mock('../hooks/useToast', () => ({ useToast: () => ({ notify }) }))
vi.mock('../hooks/useUi', () => ({ useUi: () => ({ showPrompt }) }))

const show = async (companies = BASE, jobs = state.data.jobs) => {
  state.data = { ...state.data, companies, jobs }
  return (await render(<MemoryRouter><CompaniesPage /></MemoryRouter>)).container
}
const click = (el: Element | null | undefined) => act(async () => (el as HTMLElement).click())
const button = (root: Element, text: string) => [...root.querySelectorAll('button')].find((b) => b.textContent?.includes(text))
const copyButton = (c: Element) => button(c, 'Copier le prompt pour Claude')
/** Case d'une ligne du tableau : la version mobile affiche la même dans une carte. */
const box = (c: Element, name: string) => c.querySelector<HTMLInputElement>(`table input[aria-label="Inclure ${name} dans le prompt"]`)
const exclude = (c: Element) => [...c.querySelectorAll('label')].find((l) => l.textContent?.includes('Exclure les déjà traitées'))?.querySelector('input')
const counter = (c: Element) => c.querySelector('[data-prompt-count]')?.textContent
const rows = (c: Element) => [...c.querySelectorAll('tbody tr a[href^="/entreprises/"]')].map((a) => a.textContent)
const search = (c: Element, value: string) => act(async () => {
  const input = c.querySelector<HTMLInputElement>('input[type="search"]') as HTMLInputElement
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
})
/** Noms des entreprises décrites dans un texte copié. */
const named = (text: string | undefined) => [...(text ?? '').matchAll(/^- Nom : (.*)$/gm)].map((m) => m[1])
const copied = (i = 0) => writeText.mock.calls[i]?.[0]

beforeEach(() => Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true }))
afterEach(() => { document.body.innerHTML = ''; vi.clearAllMocks(); writeText.mockImplementation(async () => undefined); state.data.jobs = [] })

describe('prompt des entreprises', () => {
  test('un clic copie le prompt de toutes les entreprises, et le confirme', async () => {
    const c = await show()
    expect(counter(c)).toBe('3 entreprises dans le prompt')
    await click(copyButton(c))
    expect(writeText).toHaveBeenCalledTimes(1)
    expect(named(copied())).toEqual(['Aéroweb', 'DataGaronne', 'Nébula'])
    expect(notify).toHaveBeenCalledWith('Prompt copié ! Vous pouvez maintenant le coller dans Claude.')
  })

  test('les cases cochées limitent le prompt, et le compteur le dit', async () => {
    const c = await show()
    await click(box(c, 'DataGaronne'))
    expect(counter(c)).toBe('1 entreprise dans le prompt')
    await click(box(c, 'Nébula'))
    expect(counter(c)).toBe('2 entreprises dans le prompt')
    await click(copyButton(c))
    expect(named(copied())).toEqual(['DataGaronne', 'Nébula'])
    await click(button(c, 'Tout décocher'))
    expect(counter(c)).toBe('3 entreprises dans le prompt')
  })

  test('une entreprise cochée reste dans le prompt quand une recherche la masque', async () => {
    const c = await show()
    await click(box(c, 'DataGaronne'))
    await search(c, 'Nébula')
    expect(rows(c)).toEqual(['Nébula'])
    await click(box(c, 'Nébula'))
    expect(counter(c)).toBe('2 entreprises dans le prompt')
    await click(copyButton(c))
    expect(named(copied())).toEqual(['DataGaronne', 'Nébula'])
  })

  test('sans case cochée, le prompt suit la liste affichée', async () => {
    const c = await show()
    await search(c, 'Nébula')
    expect(counter(c)).toBe('1 entreprise dans le prompt')
    await click(copyButton(c))
    expect(named(copied())).toEqual(['Nébula'])
  })

  test('les entreprises déjà traitées s’excluent de la liste et du prompt, même cochées', async () => {
    const c = await show()
    expect(c.textContent).toContain('Exclure les déjà traitées (1)')
    await click(box(c, 'Aéroweb'))
    await click(box(c, 'Nébula'))
    await click(exclude(c))
    expect(rows(c)).toEqual(['DataGaronne', 'Nébula'])
    expect(counter(c)).toBe('1 entreprise dans le prompt')
    expect(c.textContent).toContain('Celles que vous avez cochées, sans les déjà traitées.')
    await click(button(c, 'Tout décocher'))
    expect(counter(c)).toBe('2 entreprises dans le prompt')
    expect(c.textContent).toContain('Toutes, sauf 1 déjà contactée ou avec une candidature prête.')
    await click(copyButton(c))
    expect(named(copied())).toEqual(['DataGaronne', 'Nébula'])
  })

  test('si toutes sont déjà traitées, la page l’explique et le bouton est inactif', async () => {
    const c = await show([company('Aéroweb', { prospectStatus: 'contacted' })])
    await click(exclude(c))
    expect(counter(c)).toBe('Aucune entreprise dans le prompt')
    expect(copyButton(c)?.disabled).toBe(true)
    expect(c.textContent).toContain('Tout est déjà traité')
  })

  test('la case d’en-tête coche puis décoche la liste affichée', async () => {
    const c = await show()
    const all = c.querySelector<HTMLInputElement>('input[aria-label="Cocher toutes les entreprises affichées"]')
    await click(all)
    expect(BASE.every((x) => box(c, x.name)?.checked)).toBe(true)
    await click(box(c, 'Nébula'))
    expect(all?.indeterminate).toBe(true)
    expect(counter(c)).toBe('2 entreprises dans le prompt')
    await click(all)
    await click(all)
    expect(BASE.some((x) => box(c, x.name)?.checked)).toBe(false)
  })

  test('les offres de l’entreprise partent avec elle', async () => {
    const c = await show(BASE, [{ ...emptyJob(), companyId: 'Nébula', title: 'Alternant SOC' }])
    await click(copyButton(c))
    expect(copied()).toContain('Alternant SOC')
  })

  test('si le navigateur refuse la copie, le texte s’affiche pour une copie à la main', async () => {
    writeText.mockRejectedValue(new Error('refusé'))
    const c = await show()
    await click(copyButton(c))
    expect(notify).toHaveBeenCalledWith(expect.stringContaining('refusé'), 'error')
    expect(notify).not.toHaveBeenCalledWith(expect.stringContaining('Prompt copié'))
    expect(named(showPrompt.mock.calls[0]?.[0].text)).toEqual(['Aéroweb', 'DataGaronne', 'Nébula'])
  })

  test('sans aucune entreprise, la barre du prompt n’encombre pas la page', async () => {
    const c = await show([])
    expect(copyButton(c)).toBeUndefined()
  })
})

describe('prompt trop long', () => {
  const big = ['A', 'B', 'C', 'D'].map((n) => company(`Société ${n}`, { notes: `Notes ${n} ${'x'.repeat(18_000)}` }))
  const dialog = (c: Element) => c.querySelector('[role="dialog"]') as Element
  const parts = (c: Element) => [...dialog(c).querySelectorAll('li')]

  test('il n’est pas copié d’office : il est proposé en plusieurs prompts complets', async () => {
    const c = await show(big)
    await click(copyButton(c))
    expect(writeText).not.toHaveBeenCalled()
    expect(dialog(c).textContent).toContain('trop long')
    // Dans la barre collante, la fenêtre passerait sous l'en-tête de la page.
    expect(dialog(c).closest('[class*="sticky"]')).toBeNull()
    expect(parts(c)).toHaveLength(2)
    for (const li of parts(c)) await click(li.querySelector('button'))
    expect(writeText).toHaveBeenCalledTimes(2)
    for (const [text] of writeText.mock.calls) expect(text.length).toBeLessThanOrEqual(MAX_PROMPT_CHARS)
    expect(writeText.mock.calls.flatMap(([text]) => named(text))).toEqual(big.map((x) => x.name))
    expect(notify).toHaveBeenLastCalledWith('Prompt 2 sur 2 copié ! Vous pouvez maintenant le coller dans Claude.')
    expect(parts(c).every((li) => li.textContent?.includes('Copié'))).toBe(true)
  })

  test('il reste possible de tout copier en une fois', async () => {
    const c = await show(big)
    await click(copyButton(c))
    await click(button(dialog(c), 'Tout copier en un seul prompt'))
    expect(named(copied())).toEqual(big.map((x) => x.name))
  })

  test('au-delà de dix entreprises, la page propose aussi de découper', async () => {
    const c = await show(Array.from({ length: 12 }, (_, i) => company(`Société ${String(i).padStart(2, '0')}`)))
    await click(button(c, 'Découper en plusieurs prompts'))
    expect(parts(c)).toHaveLength(2)
    expect(dialog(c).textContent).not.toContain('trop long')
  })
})
