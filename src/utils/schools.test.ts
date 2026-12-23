import { expect, test } from 'vitest'
import { looksLikeSchool } from './schools'

test.each(['Studi', 'ISCOD', 'IFAG Toulouse', 'Mon Campus', 'École IRIS', 'IRIS', 'CESI SAS', 'MyDigitalSchool', 'CFA Numérique', 'Centre de formation Exemple', 'IPI Blagnac'])(
  '%s est signalé comme école possible',
  (name) => expect(looksLikeSchool(name)).toBe(true),
)

test.each(['', 'Orange', 'BNP Paribas', 'Airbus', 'Iris Informatique', 'Studio Graphène', 'Société d’information médicale', 'Université de Toulouse', 'CHU de Toulouse', 'Capgemini'])(
  '« %s » n’est pas signalé',
  (name) => expect(looksLikeSchool(name)).toBe(false),
)
