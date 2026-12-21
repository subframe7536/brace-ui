import { render, screen } from '@solidjs/testing-library'
import { describe, expect, it } from 'vitest'

import { Listbox } from '../index'

describe('<Listbox.GroupLabel />', () => {
  it('renders aria-hidden="true" and supports custom id', () => {
    render(() => (
      <Listbox.Root>
        <Listbox.List>
          <Listbox.Group>
            <Listbox.GroupLabel id="custom-group-label">Citrus</Listbox.GroupLabel>
            <Listbox.Item value="orange">Orange</Listbox.Item>
          </Listbox.Group>
        </Listbox.List>
      </Listbox.Root>
    ))

    const group = screen.getByRole('group')
    const label = screen.getByText('Citrus')
    expect(label.getAttribute('id')).toBe('custom-group-label')
    expect(label.getAttribute('aria-hidden')).toBe('true')
    expect(group.getAttribute('aria-labelledby')).toBe('custom-group-label')
  })
})

it('allows the group name to remain visible to assistive technology', () => {
  render(() => (
    <Listbox.Root>
      <Listbox.List>
        <Listbox.Group>
          <Listbox.GroupLabel aria-hidden="false">Fruit</Listbox.GroupLabel>
        </Listbox.Group>
      </Listbox.List>
    </Listbox.Root>
  ))
  expect(screen.getByText('Fruit').getAttribute('aria-hidden')).toBe('false')
})
