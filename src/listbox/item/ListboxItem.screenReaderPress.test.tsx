import { fireEvent, render, screen } from '@solidjs/testing-library'
import { expect, it, vi } from 'vitest'

import { Listbox } from '../index'

it('replaces the opt-in selection only once on repeated virtual clicks without pointer events', () => {
  const change = vi.fn<(value: unknown) => void>()
  render(() => (
    <Listbox.Root multiple="opt-in" defaultValue={['a']} onValueChange={change}>
      <Listbox.List>
        <Listbox.Item value="a">Apple</Listbox.Item>
        <Listbox.Item value="b">Berry</Listbox.Item>
      </Listbox.List>
    </Listbox.Root>
  ))
  const berry = screen.getByRole('option', { name: 'Berry' })
  fireEvent.click(berry, { detail: 0 })
  fireEvent.click(berry, { detail: 0 })
  expect(screen.getAllByRole('option', { selected: true })).toEqual([berry])
  expect(change.mock.calls.map(([v]) => v)).toEqual([['b']])
})
