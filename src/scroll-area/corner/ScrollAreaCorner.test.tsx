import { fireEvent, render, screen } from '@solidjs/testing-library'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ScrollArea } from '../index'

function mockViewportMetrics(viewport: HTMLDivElement) {
  const metrics = {
    clientHeight: 100,
    scrollHeight: 1000,
    clientWidth: 100,
    scrollWidth: 1000,
  }

  for (const [key, value] of Object.entries(metrics)) {
    Object.defineProperty(viewport, key, { value, configurable: true })
  }
}

describe('<ScrollArea.Corner />', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('is unmounted when there is no two-axis overflow and mounts with aria-hidden="true" when both axes overflow', () => {
    let capturedRef: HTMLDivElement | undefined

    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport data-testid="viewport">
          <div />
        </ScrollArea.Viewport>
        <ScrollArea.Scrollbar orientation="vertical" keepMounted />
        <ScrollArea.Scrollbar orientation="horizontal" keepMounted />
        <ScrollArea.Corner
          data-testid="corner"
          ref={(el) => {
            capturedRef = el
          }}
        />
      </ScrollArea.Root>
    ))

    expect(screen.queryByTestId('corner')).toBeNull()

    const viewport = screen.getByTestId('viewport') as HTMLDivElement
    mockViewportMetrics(viewport)
    fireEvent.scroll(viewport)

    const corner = screen.getByTestId('corner')
    expect(corner.tagName).toBe('DIV')
    expect(capturedRef).toBe(corner)
    expect(corner.getAttribute('aria-hidden')).toBe('true')
    expect(corner.style.position).toBe('absolute')
    expect(corner.style.bottom).toBe('0px')
    expect(corner.style.getPropertyValue('inset-inline-end')).toBe('0px')
  })

  it('allows overriding aria-hidden', () => {
    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport data-testid="viewport">
          <div />
        </ScrollArea.Viewport>
        <ScrollArea.Scrollbar orientation="vertical" keepMounted />
        <ScrollArea.Scrollbar orientation="horizontal" keepMounted />
        <ScrollArea.Corner data-testid="corner" aria-hidden={undefined} />
      </ScrollArea.Root>
    ))

    const viewport = screen.getByTestId('viewport') as HTMLDivElement
    mockViewportMetrics(viewport)
    fireEvent.scroll(viewport)

    expect(screen.getByTestId('corner').hasAttribute('aria-hidden')).toBe(false)
  })

  it('supports function render prop with functional class and style', () => {
    render(() => (
      <ScrollArea.Root>
        <ScrollArea.Viewport data-testid="viewport">
          <div />
        </ScrollArea.Viewport>
        <ScrollArea.Scrollbar orientation="vertical" keepMounted />
        <ScrollArea.Scrollbar orientation="horizontal" keepMounted />
        <ScrollArea.Corner
          class={() => 'corner-cls'}
          style={() => ({ 'background-color': 'gray' })}
          render={(props) => <div {...props} data-testid="fn-corner" />}
        />
      </ScrollArea.Root>
    ))

    const viewport = screen.getByTestId('viewport') as HTMLDivElement
    mockViewportMetrics(viewport)
    fireEvent.scroll(viewport)

    const fnCorner = screen.getByTestId('fn-corner')
    expect(fnCorner.className).toBe('corner-cls')
    expect(fnCorner.style.backgroundColor).toBe('gray')
    expect(fnCorner.style.position).toBe('absolute')
  })

  it('throws when rendered outside ScrollArea.Root', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(console, 'warn').mockImplementation(() => {})

    expect(() => render(() => <ScrollArea.Corner />)).toThrow(
      /brace-ui: ScrollAreaRootContext is missing/,
    )
  })
})
