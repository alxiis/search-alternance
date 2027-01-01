import { expect, test } from 'vitest'
import { toCsv } from './csv'

const cell = (v: string) => toCsv([[v]]).slice(1)

test('un texte qui commence comme une formule est neutralisé pour Excel', () => {
  expect(cell('=1+1')).toBe("'=1+1")
  expect(cell('@SUM(A1)')).toBe("'@SUM(A1)")
  expect(cell('=HYPERLINK("http://x";"y")')).toBe(`"'=HYPERLINK(""http://x"";""y"")"`)
  expect(cell('- relancer lundi')).toBe("'- relancer lundi")
})

test('un numéro de téléphone et un texte ordinaire restent intacts', () => {
  expect(cell('+33 6 12 34 56 78')).toBe('+33 6 12 34 56 78')
  expect(cell('Analyste SOC')).toBe('Analyste SOC')
})
