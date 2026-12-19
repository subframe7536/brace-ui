import { fireEvent, render, screen } from '@solidjs/testing-library'
import { describe, expect, it } from 'vitest'

import { ListboxPreview } from '../index'

describe('<ListboxPreview.ItemIndicator />', () => {
  it('mounts only when selected by default and supports keepMounted', () => {
    render(() => (
      <ListboxPreview.Root defaultValue="a">
        <ListboxPreview.List>
          <ListboxPreview.Item value="a">
            <ListboxPreview.ItemIndicator data-testid="ind-a">✓</ListboxPreview.ItemIndicator>
            Apple
          </ListboxPreview.Item>
          <ListboxPreview.Item value="b">
            <ListboxPreview.ItemIndicator data-testid="ind-b">✓</ListboxPreview.ItemIndicator>
            Banana
          </ListboxPreview.Item>
          <ListboxPreview.Item value="c">
            <ListboxPreview.ItemIndicator keepMounted data-testid="ind-c">
              ✓
            </ListboxPreview.ItemIndicator>
            Cherry
          </ListboxPreview.Item>
        </ListboxPreview.List>
      </ListboxPreview.Root>
    ))

    expect(screen.getByTestId('ind-a').getAttribute('aria-hidden')).toBe('true')
    expect(screen.getByTestId('ind-a').getAttribute('data-selected')).toBe('')
    expect(screen.queryByTestId('ind-b')).toBeNull()
    expect(screen.getByTestId('ind-c').hasAttribute('data-selected')).toBe(false)

    const options = screen.getAllByRole('option')
    fireEvent.click(options[1]!)
    expect(screen.getByTestId('ind-b').getAttribute('data-selected')).toBe('')
    expect(screen.queryByTestId('ind-a')).toBeNull()
  })
})
