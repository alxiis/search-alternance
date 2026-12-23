/**
 * Plusieurs onglets partagent la même base locale (le bouton de capture en ouvre un nouveau à chaque offre).
 * Après chaque écriture, un onglet prévient les autres, qui relisent la base.
 */
interface ReloaderOptions<T> {
  load: () => Promise<T>
  apply: (data: T) => void
}

export interface Reloader {
  /** Demande une relecture, dès que plus aucune écriture locale n'est en cours. */
  request: () => void
  /** Exécute une écriture locale : une relecture commencée avant elle serait périmée et sera refaite. */
  track: <R>(write: () => Promise<R>) => Promise<R>
}

export function createReloader<T>({ load, apply }: ReloaderOptions<T>): Reloader {
  let writes = 0
  let version = 0
  let wanted = false
  let loading = false

  const pump = async (): Promise<void> => {
    if (!wanted || loading || writes > 0) return
    wanted = false
    loading = true
    const startedAt = version
    try {
      const data = await load()
      if (startedAt === version) apply(data)
      else wanted = true
    } catch {
      /* Base illisible à cet instant : l'onglet garde ses données, la prochaine modification relancera la lecture. */
    } finally {
      loading = false
    }
    if (wanted) void pump()
  }

  return {
    request: () => {
      wanted = true
      void pump()
    },
    track: async (write) => {
      writes++
      version++
      try {
        return await write()
      } finally {
        writes--
        void pump()
      }
    },
  }
}

/** Canal entre les onglets de l'application, ou null si le navigateur ne le propose pas. */
export function openTabChannel(): BroadcastChannel | null {
  return typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('suivi-alternance')
}
