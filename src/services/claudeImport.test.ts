import { expect, test } from 'vitest'
import { applyImportPlan, buildImportPlan } from './claudeImport'
import { parseClaudeText } from './claudeParser'

const parse = (value: object) => {
  const parsed = parseClaudeText(JSON.stringify(value))
  if (!parsed.ok) throw new Error(parsed.error)
  return parsed.payload
}

test('les mots-clés C, C++ et C# d’un CV importé sont tous conservés', () => {
  const payload = parse({ cv: { headline: 'Dev', summary: 'Résumé', skills: ['C'], experiences: [{ title: 'Stage', organization: 'X', bullets: ['a'] }], keywords: [{ term: 'C' }, { term: 'C++' }, { term: 'C#' }] } })
  expect(payload.loneCv?.keywords.map((k) => k.term)).toEqual(['C', 'C++', 'C#'])
})

test('la même offre écrite de deux façons dans une réponse n’est créée qu’une fois', () => {
  const payload = parse({ companies: [{ name: 'Nébula', jobs: [
    { title: 'Technicien systèmes et réseaux', location: 'Toulouse' },
    { title: 'Alternance - Technicien Systèmes & Réseaux', location: 'Toulouse (31)' },
  ] }] })
  const ctx = { companies: [], jobs: [] }
  expect(applyImportPlan(buildImportPlan(payload, ctx), ctx).jobs).toHaveLength(1)
})
