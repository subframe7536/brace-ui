import { render, screen } from '@solidjs/testing-library'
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
