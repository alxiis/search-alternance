// @vitest-environment jsdom
import { act } from 'react'
import { expect, test } from 'vitest'
import { render } from '../test/render'
import { useDraft } from './useDraft'

interface Value { city: string; skills: string[] }
let set: ReturnType<typeof useDraft<Value>>[1]

function Form({ source }: { source: Value }) {
  const [draft, setField] = useDraft(source)
  set = setField
  return <p>{`${draft.city} | ${draft.skills.join(',')}`}</p>
}

test('une modification faite ailleurs est reprise, sauf sur le champ en cours de saisie', async () => {
  const view = await render(<Form source={{ city: 'Toulouse', skills: ['AD'] }} />)
  await act(async () => set('city', 'Colomiers'))
  await view.rerender(<Form source={{ city: 'Paris', skills: ['AD', 'Python'] }} />)
  expect(view.container.textContent).toBe('Colomiers | AD,Python')
})
