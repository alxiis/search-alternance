import { describe, expect, test } from 'vitest'
import { termKey, unique } from './text'

describe('unique', () => {
  test('garde C, C++ et C# comme trois compétences différentes', () => {
    expect(unique(['C', 'C++', 'C#', 'Python'])).toEqual(['C', 'C++', 'C#', 'Python'])
  })

  test('retire toujours les doublons de casse, d’accents et de ponctuation', () => {
    expect(unique(['Réseaux', 'reseaux', 'Node.js', 'node js', ''])).toEqual(['Réseaux', 'Node.js'])
  })
})

test('termKey distingue les langages dont le nom contient un symbole', () => {
  expect(new Set(['C', 'C++', 'C#'].map(termKey)).size).toBe(3)
})
