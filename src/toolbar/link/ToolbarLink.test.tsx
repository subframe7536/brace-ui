import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { describe, expect, it } from 'vitest'

import type { Orientation } from '../../internals/types'
import { Toolbar, ToolbarLinkDataAttributes } from '../index'

describe('<Toolbar.Link />', () => {
  it('renders an anchor with data-orientation and forwards ref', () => {
    let capturedRef: HTMLAnchorElement | undefined

    render(() => (
      <Toolbar.Root>
        <Toolbar.Link
          data-testid="link"
          href="https://base-ui.com"
          ref={(el) => {
            capturedRef = el
          }}
        >
          Docs
        </Toolbar.Link>
      </Toolbar.Root>
    ))

    const link = screen.getByTestId('link')
    expect(link).toBe(screen.getByRole('link', { name: 'Docs' }))
    expect(link.tagName).toBe('A')
    expect(link.getAttribute(ToolbarLinkDataAttributes.orientation)).toBe('horizontal')
    expect(link.getAttribute('tabindex')).toBe('0')
    expect(capturedRef).toBe(link)
  })

  it('throws when rendered outside Toolbar.Root', () => {
    expect(() =>
      render(() => <Toolbar.Link href="https://base-ui.com">Orphan</Toolbar.Link>),
    ).toThrow(
      'brace-ui: ToolbarRootContext is missing. Ensure it is rendered within <ToolbarRootProvider>.',
    )
  })

  it('participates in roving focus and ignores disabled toolbar/group state', () => {
    render(() => (
      <Toolbar.Root disabled>
        <Toolbar.Button>Before</Toolbar.Button>
        <Toolbar.Group disabled>
          <Toolbar.Link href="https://base-ui.com">Docs</Toolbar.Link>
        </Toolbar.Group>
        <Toolbar.Button>After</Toolbar.Button>
      </Toolbar.Root>
    ))

    const [before, after] = screen.getAllByRole('button')
    const link = screen.getByRole('link', { name: 'Docs' })

    expect(link.hasAttribute('data-disabled')).toBe(false)
    expect(link.hasAttribute('aria-disabled')).toBe(false)

    before!.focus()
    fireEvent.keyDown(before!, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(link)

    fireEvent.keyDown(link, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(after)
  })

  it('passes reactive state to functional class, style, and render', () => {
    const [orientation, setOrientation] = createSignal<Orientation>('horizontal')

    render(() => (
      <Toolbar.Root orientation={orientation()}>
        <Toolbar.Link
          href="https://base-ui.com"
          class={(state) => ['tb-link', { 'is-vertical': state.orientation === 'vertical' }]}
          style={(state) => ({ display: state.orientation === 'vertical' ? 'block' : 'inline' })}
          render={(props, state) => <a {...props} data-state-orient={state.orientation} />}
        >
          Docs
        </Toolbar.Link>
      </Toolbar.Root>
    ))

    const link = screen.getByRole('link', { name: 'Docs' })
    expect(link.classList.contains('tb-link')).toBe(true)
    expect(link.classList.contains('is-vertical')).toBe(false)
    expect(link.style.display).toBe('inline')
    expect(link.getAttribute('data-state-orient')).toBe('horizontal')

    setOrientation('vertical')
    flush()

    expect(link.classList.contains('is-vertical')).toBe(true)
    expect(link.style.display).toBe('block')
    expect(link.getAttribute('data-state-orient')).toBe('vertical')
  })
})
