import { render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { describe, expect, it } from 'vitest'

import { Toolbar, ToolbarGroupDataAttributes } from '../index'

describe('<Toolbar.Group />', () => {
  it('renders role="group", orientation attribute, and forwards ref', () => {
    let capturedRef: HTMLDivElement | undefined

    render(() => (
      <Toolbar.Root>
        <Toolbar.Group
          data-testid="group"
          ref={(el) => {
            capturedRef = el
          }}
        />
      </Toolbar.Root>
    ))

    const group = screen.getByTestId('group')
    expect(group).toBe(screen.getByRole('group'))
    expect(group.tagName).toBe('DIV')
    expect(group.getAttribute(ToolbarGroupDataAttributes.orientation)).toBe('horizontal')
    expect(group.hasAttribute(ToolbarGroupDataAttributes.disabled)).toBe(false)
    expect(capturedRef).toBe(group)
  })

  it('throws when rendered outside Toolbar.Root', () => {
    expect(() => render(() => <Toolbar.Group />)).toThrow(
      'brace-ui: ToolbarRootContext is missing. Ensure it is rendered within <ToolbarRootProvider>.',
    )
  })

  describe('prop: disabled', () => {
    it('disables all toolbar items except links in the group', () => {
      render(() => (
        <Toolbar.Root>
          <Toolbar.Group disabled>
            <Toolbar.Button>Action</Toolbar.Button>
            <Toolbar.Link href="https://base-ui.com">Link</Toolbar.Link>
            <Toolbar.Input defaultValue="" />
          </Toolbar.Group>
        </Toolbar.Root>
      ))

      const group = screen.getByRole('group')
      expect(group.hasAttribute(ToolbarGroupDataAttributes.disabled)).toBe(true)

      for (const item of [screen.getByRole('button'), screen.getByRole('textbox')]) {
        expect(item.getAttribute('aria-disabled')).toBe('true')
        expect(item.hasAttribute('data-disabled')).toBe(true)
      }

      const link = screen.getByRole('link', { name: 'Link' })
      expect(link.hasAttribute('data-disabled')).toBe(false)
      expect(link.hasAttribute('aria-disabled')).toBe(false)
    })

    it('passes reactive state to functional class, style, and render', () => {
      const [disabled, setDisabled] = createSignal(false)

      render(() => (
        <Toolbar.Root orientation="vertical">
          <Toolbar.Group
            disabled={disabled()}
            class={(state) => ['tb-group', { 'is-disabled': state.disabled }]}
            style={(state) => ({ opacity: state.disabled ? '0.5' : '1' })}
            render={(props, state) => (
              <section
                {...props}
                data-state-disabled={String(state.disabled)}
                data-state-orient={state.orientation}
              />
            )}
          />
        </Toolbar.Root>
      ))

      const group = screen.getByRole('group')
      expect(group.tagName).toBe('SECTION')
      expect(group.classList.contains('tb-group')).toBe(true)
      expect(group.classList.contains('is-disabled')).toBe(false)
      expect(group.style.opacity).toBe('1')
      expect(group.getAttribute('data-state-disabled')).toBe('false')
      expect(group.getAttribute('data-state-orient')).toBe('vertical')

      setDisabled(true)
      flush()

      expect(group.classList.contains('is-disabled')).toBe(true)
      expect(group.style.opacity).toBe('0.5')
      expect(group.getAttribute('data-state-disabled')).toBe('true')
    })
  })
})
