import { useCallback, useEffect, useRef, useState } from 'react'

export type SaveState = 'idle' | 'saving' | 'saved' | 'error'

/** Contenu comparé sans `updatedAt`, qui change à chaque enregistrement. */
const content = (value: unknown): string => JSON.stringify(value, (key, v: unknown) => (key === 'updatedAt' ? undefined : v))

/**
 * Sauvegarde automatique (débouncée) d'un brouillon de formulaire.
 * Ne sauvegarde pas tant que le brouillon est identique à la valeur de départ.
 * Une saisie encore en attente est enregistrée aussitôt si l'on quitte la page ou l'onglet.
 *
 * `stored` : la valeur enregistrée, si elle peut changer ailleurs. Un brouillon qui vient de la reprendre n'a rien à
 * enregistrer ; le réécrire effacerait ce que l'autre onglet a saisi entre-temps.
 */
export function useAutosave<T>(draft: T, save: (value: T) => Promise<void>, stored?: T, delayMs = 700): SaveState {
  const [state, setState] = useState<SaveState>('idle')
  const lastSaved = useRef(JSON.stringify(draft))
  const pending = useRef<{ value: T; serialized: string } | null>(null)
  const saveRef = useRef(save)
  saveRef.current = save

  const flush = useCallback(() => {
    const next = pending.current
    if (!next) return
    pending.current = null
    setState('saving')
    saveRef.current(next.value).then(
      () => {
        lastSaved.current = next.serialized
        setState('saved')
      },
      () => setState('error'),
    )
  }, [])

  useEffect(() => {
    const serialized = JSON.stringify(draft)
    if (stored !== undefined && content(draft) === content(stored)) lastSaved.current = serialized
    pending.current = serialized === lastSaved.current ? null : { value: draft, serialized }
    if (!pending.current) return
    const timer = setTimeout(flush, delayMs)
    return () => clearTimeout(timer)
  }, [draft, stored, delayMs, flush])

  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') flush()
    }
    window.addEventListener('pagehide', flush)
    document.addEventListener('visibilitychange', onHide)
    return () => {
      window.removeEventListener('pagehide', flush)
      document.removeEventListener('visibilitychange', onHide)
      flush()
    }
  }, [flush])

  return state
}
