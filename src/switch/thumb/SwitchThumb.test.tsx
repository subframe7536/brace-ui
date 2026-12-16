import { fireEvent, render, screen } from '@solidjs/testing-library'
import { describe, expect, it } from 'vitest'

import { Switch, SwitchThumbDataAttributes } from '../index'

describe('<Switch.Thumb />', () => {
  it('supports functional class, style, and render function', () => {
    render(() => (
      <Switch.Root>
        <Switch.Thumb
          data-testid="thumb"
          class={(state) => (state.checked ? 'thumb-on' : 'thumb-off')}
          style={(state) => ({ opacity: state.checked ? '1' : '0.4' })}
          render={(props, state) => <span {...props} data-state-checked={String(state.checked)} />}
        />
      </Switch.Root>
    ))

    const sw = screen.getByRole('switch')
    const thumb = screen.getByTestId('thumb')

    expect(thumb.classList.contains('thumb-off')).toBe(true)
    expect(thumb.style.opacity).toBe('0.4')
    expect(thumb.getAttribute('data-state-checked')).toBe('false')
    expect(thumb.hasAttribute(SwitchThumbDataAttributes.unchecked)).toBe(true)

    fireEvent.click(sw)

    expect(thumb.classList.contains('thumb-on')).toBe(true)
    expect(thumb.style.opacity).toBe('1')
    expect(thumb.getAttribute('data-state-checked')).toBe('true')
    expect(thumb.hasAttribute(SwitchThumbDataAttributes.checked)).toBe(true)
  })

  it('throws when rendered outside Switch.Root', () => {
    expect(() => render(() => <Switch.Thumb />)).toThrow(/brace-ui: SwitchRootContext is missing/)
  })
})
