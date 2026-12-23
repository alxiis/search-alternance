import { useCallback, useEffect, useRef, useState } from 'react'

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b)

/**
 * Brouillon d'un formulaire qui suit sa source. Si elle change ailleurs (autre onglet, import), les champs
 * que l'on n'est pas en train de modifier reprennent la nouvelle valeur ; les autres gardent la saisie.
 * `updatedAt` est ignoré : il change à chaque enregistrement et relancerait la sauvegarde sans fin.
 */
export function useDraft<T extends object>(source: T): [T, <K extends keyof T>(key: K, value: T[K]) => void] {
  const [draft, setDraft] = useState<T>(source)
  const known = useRef<T>(source)

  useEffect(() => {
    const previous = known.current
    known.current = source
    if (previous === source) return
    setDraft((cur) => {
      const changed = (Object.keys(source) as Array<keyof T>).filter(
        (k) => k !== 'updatedAt' && same(cur[k], previous[k]) && !same(source[k], cur[k]),
      )
      return changed.length ? { ...cur, ...Object.fromEntries(changed.map((k) => [k, source[k]])) } : cur
    })
  }, [source])

  const setField = useCallback(<K extends keyof T>(key: K, value: T[K]) => setDraft((cur) => ({ ...cur, [key]: value })), [])
  return [draft, setField]
}
