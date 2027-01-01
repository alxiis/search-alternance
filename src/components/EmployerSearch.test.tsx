// @vitest-environment jsdom
import { act } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { expect, test } from 'vitest'
import { render } from '../test/render'
import { EmployerSearch } from './EmployerSearch'

const show = async (terms: string[]) =>
  (await render(<MemoryRouter><EmployerSearch terms={terms} where="Colomiers" radiusKm={40} place={null} /></MemoryRouter>)).container
const hellowork = (c: HTMLElement) =>
  new URL([...c.querySelectorAll('a')].find((a) => a.textContent?.includes('HelloWork'))?.href ?? '').searchParams.get('k')

test('choisir une technologie change la recherche ouverte', async () => {
  const container = await show(['Zabbix', 'Ansible'])
  expect(hellowork(container)).toBe('Zabbix')
  const ansible = [...container.querySelectorAll('button')].find((b) => b.textContent === 'Ansible')
  await act(async () => ansible?.click())
  expect(hellowork(container)).toBe('Ansible')
  expect(ansible?.getAttribute('aria-pressed')).toBe('true')
})

test('sans technologie ni mot-clé, la carte renvoie aux critères au lieu de liens vides', async () => {
  const container = await show([])
  expect([...container.querySelectorAll('a')].map((a) => a.getAttribute('href'))).toEqual(['/criteres'])
})
