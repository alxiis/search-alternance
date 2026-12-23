import { expect, test } from 'vitest'
import { hydrateCriteria, hydrateSettings } from './factories'

test('une recherche enregistrée avant les intitulés multiples reste lisible', () => {
  expect(hydrateCriteria({ id: 'a', jobTitle: 'Dev' }).otherTitles).toEqual([])
})
test('un lieu mémorisé incomplet est oublié, un lieu valide est gardé', () => {
  const place = { query: 'colomiers', code: '31149', name: 'Colomiers', department: '31', postalCode: '31770', lat: 43.6, lon: 1.3 }
  expect(hydrateSettings({ place }).place).toEqual(place)
  expect(hydrateSettings({ place: { ...place, lat: 'x' } }).place).toBeNull()
  expect(hydrateSettings({}).place).toBeNull()
})
