import { termKey } from './text'

/** Vrai si l'on passe de `a` à `b` en `max` corrections au plus (distance de Levenshtein). */
function within(a: string, b: string, max: number): boolean {
  if (Math.abs(a.length - b.length) > max) return false
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const current = [i]
    for (let j = 1; j <= b.length; j++) {
      current.push(Math.min((previous[j] ?? 0) + 1, (current[j - 1] ?? 0) + 1, (previous[j - 1] ?? 0) + (a[i - 1] === b[j - 1] ? 0 : 1)))
    }
    if (Math.min(...current) > max) return false
    previous = current
  }
  return (previous[b.length] ?? 0) <= max
}

/** Sigles présents dans les textes (« SOC », « IAM », « AD ») : ils se cherchent en entier, pas comme un début de mot. */
function acronymsOf(texts: string[]): Set<string> {
  return new Set(texts.flatMap((t) => (t.match(/(?<![\p{L}\d])\p{Lu}[\p{Lu}\d]{1,3}(?![\p{L}\d])/gu) ?? []).map(termKey)))
}

/**
 * Pour chaque texte, dit s'il répond à la recherche. Tous les mots saisis doivent être trouvés :
 * - un sigle ou une lettre seule : mot entier (« soc » ne trouve pas « société ») ;
 * - sinon le début d'un mot, ou une partie de mot à partir de 5 lettres (« sécurité » trouve « cybersécurité ») ;
 * - si un mot n'est trouvé nulle part, une ou deux fautes de frappe sont tolérées.
 */
export function matchTexts(query: string, texts: string[]): boolean[] {
  const words = termKey(query).split(' ').filter(Boolean)
  if (!words.length) return texts.map(() => true)
  const documents = texts.map((t) => [...new Set(termKey(t).split(' '))])
  const acronyms = acronymsOf(texts)

  const hits = words.map((word) => {
    const whole = word.length === 1 || acronyms.has(word)
    const found = documents.map((doc) =>
      doc.some((w) => (whole ? w === word || w === `${word}s` : w.startsWith(word) || (word.length >= 5 && w.includes(word)))),
    )
    if (word.length < 5 || found.some(Boolean)) return found
    const max = word.length >= 8 ? 2 : 1
    return documents.map((doc) => doc.some((w) => within(word, w, max) || (w.length > word.length && within(word, w.slice(0, word.length), max))))
  })
  return texts.map((_, i) => hits.every((found) => found[i]))
}
