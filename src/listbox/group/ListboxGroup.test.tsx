import { render, screen } from '@solidjs/testing-library'
import { describe, expect, it } from 'vitest'

import { ListboxPreview } from '../index'

describe('<ListboxPreview.Group />', () => {
  it('renders role="group" and links to its GroupLabel via aria-labelledby', () => {
    render(() => (
      <ListboxPreview.Root>
        <ListboxPreview.List>
          <ListboxPreview.Group>
            <ListboxPreview.GroupLabel>Fruits</ListboxPreview.GroupLabel>
            <ListboxPreview.Item value="a">Apple</ListboxPreview.Item>
          </ListboxPreview.Group>
        </ListboxPreview.List>
      </ListboxPreview.Root>
    ))

    const group = screen.getByRole('group')
    const label = screen.getByText('Fruits')
    expect(label.id).toBeTruthy()
    expect(group.getAttribute('aria-labelledby')).toBe(label.id)
  })
})
