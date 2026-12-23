import { expect, test } from 'vitest'
import { suggestTitles } from './titleFamilies'

test('un métier de la cybersécurité suggère les intitulés d’administration systèmes', () => {
  expect(suggestTitles('Alternant cybersécurité', [])).toContain('Administrateur systèmes et réseaux')
})
test('un intitulé déjà retenu n’est pas suggéré, quelle que soit sa casse', () => {
  const out = suggestTitles('Analyste SOC', ['administrateur SYSTEMES et réseaux'])
  expect(out.length).toBeGreaterThan(0)
  expect(out).not.toContain('Analyste SOC')
  expect(out).not.toContain('Administrateur systèmes et réseaux')
})
test('un métier inconnu ou vide ne suggère rien', () => {
  expect(suggestTitles('Comptable', [])).toEqual([])
  expect(suggestTitles('', [])).toEqual([])
})
