import { render, screen } from '@solidjs/testing-library'
import { createSignal, flush, Show } from 'solid-js'
import { describe, expect, it } from 'vitest'

import { Listbox } from '../index'

describe('<Listbox.Group />', () => {
  it('renders role="group" and links to its GroupLabel via aria-labelledby', () => {
    render(() => (
      <Listbox.Root>
        <Listbox.List>
          <Listbox.Group>
            <Listbox.GroupLabel>Fruits</Listbox.GroupLabel>
            <Listbox.Item value="a">Apple</Listbox.Item>
          </Listbox.Group>
        </Listbox.List>
      </Listbox.Root>
    ))

    const group = screen.getByRole('group')
    const label = screen.getByText('Fruits')
    expect(label.id).toBeTruthy()
    expect(group.getAttribute('aria-labelledby')).toBe(label.id)
  })
})

it('removes the label reference when the group label unmounts', () => {
  const [visible, setVisible] = createSignal(true)
  render(() => (
    <Listbox.Root>
      <Listbox.List>
        <Listbox.Group>
          <Show when={visible()}>
            <Listbox.GroupLabel>Fruit</Listbox.GroupLabel>
          </Show>
        </Listbox.Group>
      </Listbox.List>
    </Listbox.Root>
  ))
  const group = screen.getByRole('group', { name: 'Fruit' })
  setVisible(false)
  flush()
  expect(group.hasAttribute('aria-labelledby')).toBe(false)
})
