import { describe, expect, test, vi } from 'vitest'
import { createReloader } from './tabSync'

const deferred = <T>() => {
  let resolve!: (v: T) => void
  const promise = new Promise<T>((r) => { resolve = r })
  return { promise, resolve }
}
const flush = () => new Promise((r) => setTimeout(r, 0))

describe('createReloader', () => {
  test('applique les données relues quand rien n’est en cours', async () => {
    const apply = vi.fn()
    const r = createReloader({ load: async () => 'base', apply })
    r.request()
    await flush()
    expect(apply).toHaveBeenCalledExactlyOnceWith('base')
  })

  test('attend la fin d’une écriture locale avant de relire', async () => {
    const load = vi.fn(async () => 'base')
    const write = deferred<void>()
    const r = createReloader({ load, apply: () => undefined })
    const done = r.track(() => write.promise)
    r.request()
    await flush()
    expect(load).not.toHaveBeenCalled()
    write.resolve()
    await done
    await flush()
    expect(load).toHaveBeenCalledOnce()
  })

  test('une modification locale pendant la relecture n’est pas écrasée : on relit après', async () => {
    const first = deferred<string>()
    const results = [first.promise, Promise.resolve('récent')]
    const apply = vi.fn()
    const r = createReloader({ load: () => results.shift() ?? Promise.resolve('?'), apply })
    r.request()
    await flush()
    await r.track(async () => undefined)
    first.resolve('périmé')
    await flush()
    expect(apply).toHaveBeenCalledExactlyOnceWith('récent')
  })

  test('une écriture en échec ne bloque pas les relectures suivantes', async () => {
    const apply = vi.fn()
    const r = createReloader({ load: async () => 'base', apply })
    await expect(r.track(async () => { throw new Error('quota') })).rejects.toThrow('quota')
    r.request()
    await flush()
    expect(apply).toHaveBeenCalledOnce()
  })
})
