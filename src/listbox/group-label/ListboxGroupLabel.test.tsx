import { render, screen } from '@solidjs/testing-library'
import { describe, expect, it } from 'vitest'

import { ListboxPreview } from '../index'

describe('<ListboxPreview.GroupLabel />', () => {
  it('renders aria-hidden="true" and supports custom id', () => {
    render(() => (
      <ListboxPreview.Root>
        <ListboxPreview.List>
          <ListboxPreview.Group>
            <ListboxPreview.GroupLabel id="custom-group-label">Citrus</ListboxPreview.GroupLabel>
            <ListboxPreview.Item value="orange">Orange</ListboxPreview.Item>
          </ListboxPreview.Group>
        </ListboxPreview.List>
      </ListboxPreview.Root>
    ))

    const group = screen.getByRole('group')
    const label = screen.getByText('Citrus')
    expect(label.getAttribute('id')).toBe('custom-group-label')
    expect(label.getAttribute('aria-hidden')).toBe('true')
    expect(group.getAttribute('aria-labelledby')).toBe('custom-group-label')
  })
})
