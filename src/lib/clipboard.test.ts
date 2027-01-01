// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { copyText } from './clipboard'

const writeText = vi.fn(async (_text: string) => undefined)
const setExecCommand = (result: boolean | undefined) => Object.defineProperty(document, 'execCommand', { value: result === undefined ? undefined : () => result, configurable: true })

beforeEach(() => Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true }))
afterEach(() => { document.body.innerHTML = ''; vi.clearAllMocks(); writeText.mockImplementation(async () => undefined) })

test('le texte passe par l’API Clipboard', async () => {
  expect(await copyText('bonjour')).toBe(true)
  expect(writeText).toHaveBeenCalledWith('bonjour')
})

test.each([[true, true], [false, false], [undefined, false]])('API refusée, méthode de secours %s : résultat %s', async (exec, expected) => {
  writeText.mockRejectedValue(new Error('refusé'))
  setExecCommand(exec)
  expect(await copyText('bonjour')).toBe(expected)
  expect(document.querySelector('textarea')).toBeNull()
})

test('la méthode de secours rend le focus au bouton cliqué', async () => {
  writeText.mockRejectedValue(new Error('refusé'))
  setExecCommand(false)
  // Dans un vrai navigateur, sélectionner un champ lui donne le focus ; jsdom ne le fait pas.
  vi.spyOn(HTMLTextAreaElement.prototype, 'select').mockImplementation(function (this: HTMLTextAreaElement) { this.focus() })
  const button = document.body.appendChild(document.createElement('button'))
  button.focus()
  await copyText('bonjour')
  expect(document.activeElement).toBe(button)
})
