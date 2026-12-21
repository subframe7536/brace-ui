import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush, Show } from 'solid-js'
import { describe, expect, it } from 'vitest'

import { Listbox } from '../index'

describe('<Listbox.Label />', () => {
  it('associates with List via aria-labelledby and focuses the tab-stop item on click', () => {
    render(() => (
      <Listbox.Root defaultValue="b">
        <Listbox.Label>Choose a fruit</Listbox.Label>
        <Listbox.List>
          <Listbox.Item value="a">Apple</Listbox.Item>
          <Listbox.Item value="b">Banana</Listbox.Item>
        </Listbox.List>
      </Listbox.Root>
    ))

    const label = screen.getByText('Choose a fruit')
    const list = screen.getByRole('listbox')
    const options = screen.getAllByRole('option')

    expect(label.id).toBeTruthy()
    expect(list.getAttribute('aria-labelledby')).toBe(label.id)

    fireEvent.click(label)
    expect(document.activeElement).toBe(options[1])
  })
})

it('stops naming the list when removed', () => {
  const [visible, setVisible] = createSignal(true)
  render(() => (
    <Listbox.Root>
      <Show when={visible()}>
        <Listbox.Label>Fruit</Listbox.Label>
      </Show>
      <Listbox.List />
    </Listbox.Root>
  ))
  const list = screen.getByRole('listbox', { name: 'Fruit' })
  setVisible(false)
  flush()
  expect(list.hasAttribute('aria-labelledby')).toBe(false)
})
it('focuses a list that supplies its own id', () => {
  render(() => (
    <Listbox.Root>
      <Listbox.Label>Fruit</Listbox.Label>
      <Listbox.List id="fruit" />
    </Listbox.Root>
  ))
  fireEvent.click(screen.getByText('Fruit'))
  expect(document.activeElement).toBe(screen.getByRole('listbox', { name: 'Fruit' }))
  expect(document.activeElement?.id).toBe('fruit')
})
it('does not focus disabled lists', () => {
  render(() => (
    <Listbox.Root disabled>
      <Listbox.Label>Fruit</Listbox.Label>
      <Listbox.List />
    </Listbox.Root>
  ))
  fireEvent.click(screen.getByText('Fruit'))
  expect(document.activeElement).toBe(document.body)
})
it('uses the id supplied by the rendered label element', () => {
  render(() => (
    <Listbox.Root>
      <Listbox.Label render={(props) => <div {...props} id="fruit-name" />}>Fruit</Listbox.Label>
      <Listbox.List />
    </Listbox.Root>
  ))
  expect(screen.getByRole('listbox').getAttribute('aria-labelledby')).toBe('fruit-name')
})
it('prevents double-click text selection without blocking nested controls', () => {
  render(() => (
    <Listbox.Root>
      <Listbox.Label>
        Fruit<button>Help</button>
      </Listbox.Label>
      <Listbox.List />
    </Listbox.Root>
  ))
  expect(fireEvent.mouseDown(screen.getByText('Fruit'), { detail: 2 })).toBe(false)
  expect(fireEvent.mouseDown(screen.getByRole('button'), { detail: 2 })).toBe(true)
})
