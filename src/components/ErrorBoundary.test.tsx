// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { render } from '../test/render'
import { ErrorBoundary } from './ErrorBoundary'

const Broken = (): never => { throw new Error('statut inconnu') }

// React signale lui-même l'erreur dans la console : attendu ici.
beforeEach(() => { vi.spyOn(console, 'error').mockImplementation(() => undefined) })
afterEach(() => { vi.restoreAllMocks() })

test('une erreur d’affichage montre un message et une issue, pas une page blanche', async () => {
  const { container } = await render(<ErrorBoundary resetKey="/offres"><Broken /></ErrorBoundary>)
  expect(container.querySelector('[role=alert]')?.textContent).toContain('statut inconnu')
  expect(container.querySelector('a[href="#/donnees"]')).not.toBeNull()
})

test('changer de page fait disparaître l’erreur', async () => {
  const view = await render(<ErrorBoundary resetKey="/offres"><Broken /></ErrorBoundary>)
  await view.rerender(<ErrorBoundary resetKey="/profil"><p>Profil</p></ErrorBoundary>)
  expect(view.container.textContent).toBe('Profil')
})
