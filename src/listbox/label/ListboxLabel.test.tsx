import { fireEvent, render, screen } from '@solidjs/testing-library'
import { describe, expect, it } from 'vitest'

import { ListboxPreview } from '../index'

describe('<ListboxPreview.Label />', () => {
  it('associates with List via aria-labelledby and focuses the tab-stop item on click', () => {
    render(() => (
      <ListboxPreview.Root defaultValue="b">
        <ListboxPreview.Label>Choose a fruit</ListboxPreview.Label>
        <ListboxPreview.List>
          <ListboxPreview.Item value="a">Apple</ListboxPreview.Item>
          <ListboxPreview.Item value="b">Banana</ListboxPreview.Item>
        </ListboxPreview.List>
      </ListboxPreview.Root>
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
