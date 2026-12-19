import { fireEvent, render, screen } from '@solidjs/testing-library'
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
