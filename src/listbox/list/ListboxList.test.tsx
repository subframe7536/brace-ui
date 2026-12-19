import { fireEvent, render, screen } from '@solidjs/testing-library'
import { describe, expect, it } from 'vitest'

import { ListboxPreview } from '../index'

describe('<ListboxPreview.List />', () => {
  it('renders role="listbox", tabindex="-1", orientation, and disabled attributes', () => {
    render(() => (
      <ListboxPreview.Root disabled orientation="horizontal">
        <ListboxPreview.List>
          <ListboxPreview.Item value="a">Apple</ListboxPreview.Item>
        </ListboxPreview.List>
      </ListboxPreview.Root>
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
      <ListboxPreview.Root defaultValue="b">
        <ListboxPreview.List>
          <ListboxPreview.Item value="a">Apple</ListboxPreview.Item>
          <ListboxPreview.Item value="b">Banana</ListboxPreview.Item>
        </ListboxPreview.List>
      </ListboxPreview.Root>
    ))

    const list = screen.getByRole('listbox')
    const options = screen.getAllByRole('option')

    fireEvent.focusIn(list)
    expect(document.activeElement).toBe(options[1])
  })
})
