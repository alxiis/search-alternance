import { describe, expect, test } from 'vitest'
import { atsNormalize, countTerm } from './ats'

const count = (text: string, ...forms: string[]) => countTerm(atsNormalize(text), forms)

describe('countTerm', () => {
  test('ne prend pas une lettre élidée (« c’est ») pour le langage C', () => {
    expect(count("C'est un projet mené à l’IPI, j'ai appris", 'C')).toBe(0)
  })

  test('ne prend pas « R&D » pour le langage R', () => {
    expect(count('Stage au service R&D', 'R')).toBe(0)
    expect(count('Stage au service R&D', 'R&D')).toBe(1)
  })

  test('trouve le langage C quand il est vraiment cité', () => {
    expect(count('Langages : C, C++ et Python', 'C')).toBe(1)
  })

  test('trouve le mot qui suit une élision', () => {
    expect(count("Mise en place de l'automatisation", 'automatisation')).toBe(1)
  })
})
