// @vitest-environment jsdom
import { StrictMode } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { render } from '../test/render'
import { useAutosave } from './useAutosave'
import { useDraft } from './useDraft'

function Form({ draft, save }: { draft: string; save: (v: string) => Promise<void> }) {
  useAutosave(draft, save)
  return null
}

beforeEach(() => { vi.useFakeTimers() })
afterEach(() => { vi.useRealTimers() })

test('quitter la page avant le délai enregistre quand même la saisie', async () => {
  const save = vi.fn(async (_: string) => undefined)
  const view = await render(<StrictMode><Form draft="Alpha" save={save} /></StrictMode>)
  await view.rerender(<StrictMode><Form draft="Beta" save={save} /></StrictMode>)
  expect(save).not.toHaveBeenCalled()
  await view.unmount()
  expect(save).toHaveBeenCalledExactlyOnceWith('Beta')
})

test('fermer l’onglet enregistre la saisie en attente, une seule fois', async () => {
  const save = vi.fn(async (_: string) => undefined)
  const view = await render(<Form draft="Alpha" save={save} />)
  await view.rerender(<Form draft="Beta" save={save} />)
  window.dispatchEvent(new Event('pagehide'))
  expect(save).toHaveBeenCalledExactlyOnceWith('Beta')
  await vi.advanceTimersByTimeAsync(1000)
  await view.unmount()
  expect(save).toHaveBeenCalledOnce()
})

test('sans modification, rien n’est enregistré', async () => {
  const save = vi.fn(async (_: string) => undefined)
  const view = await render(<Form draft="Alpha" save={save} />)
  await view.unmount()
  expect(save).not.toHaveBeenCalled()
})

test('une modification reprise d’un autre onglet n’est pas réenregistrée', async () => {
  const save = vi.fn(async (_: unknown) => undefined)
  function Synced({ source }: { source: { city: string; updatedAt: string } }) {
    const [draft] = useDraft(source)
    useAutosave(draft, save, source)
    return <p>{draft.city}</p>
  }
  const view = await render(<Synced source={{ city: 'Toulouse', updatedAt: '1' }} />)
  await view.rerender(<Synced source={{ city: 'Colomiers', updatedAt: '2' }} />)
  expect(view.container.textContent).toBe('Colomiers')
  await vi.advanceTimersByTimeAsync(1000)
  await view.unmount()
  expect(save).not.toHaveBeenCalled()
})
