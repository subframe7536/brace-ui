import { fireEvent, render, screen } from '@solidjs/testing-library'
import { describe, expect, it } from 'vitest'

import { Listbox } from '../index'

describe('<Listbox.List />', () => {
  it('renders role="listbox", tabindex="-1", orientation, and disabled attributes', () => {
    render(() => (
      <Listbox.Root disabled orientation="horizontal">
        <Listbox.List>
          <Listbox.Item value="a">Apple</Listbox.Item>
        </Listbox.List>
      </Listbox.Root>
    ))

    const list = screen.getByRole('listbox')
    expect(list.getAttribute('tabindex')).toBe('-1')
    expect(list.getAttribute('aria-orientation')).toBe('horizontal')
    expect(list.getAttribute('data-orientation')).toBe('horizontal')
    expect(list.getAttribute('aria-disabled')).toBe('true')
    expect(list.getAttribute('data-disabled')).toBe('')
  })

  it('forwards focus from the list container to the tab-stop item', () => {
    render(() => (
      <Listbox.Root defaultValue="b">
        <Listbox.List>
          <Listbox.Item value="a">Apple</Listbox.Item>
          <Listbox.Item value="b">Banana</Listbox.Item>
        </Listbox.List>
      </Listbox.Root>
    ))

    const list = screen.getByRole('listbox')
    const options = screen.getAllByRole('option')

    fireEvent.focusIn(list)
    expect(document.activeElement).toBe(options[1])
  })
})
