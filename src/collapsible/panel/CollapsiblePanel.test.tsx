import { fireEvent, render, screen } from '@solidjs/testing-library'
import { Show, createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { REASONS } from '../../internals/reasons'
import { Collapsible, CollapsiblePanelCssVars, CollapsiblePanelDataAttributes } from '../index'

const PANEL_CONTENT = 'Collapsible body'

describe('<Collapsible.Panel />', () => {
  it('throws when rendered outside Collapsible.Root', () => {
    expect(() => render(() => <Collapsible.Panel>Orphan</Collapsible.Panel>)).toThrow(
      /@subf\/ui: CollapsibleRootContext is missing/,
    )
  })

  it('unmounts by default when closed and mounts when opened', () => {
    render(() => (
      <Collapsible.Root>
        <Collapsible.Trigger>Toggle</Collapsible.Trigger>
        <Collapsible.Panel>{PANEL_CONTENT}</Collapsible.Panel>
      </Collapsible.Root>
    ))

    expect(screen.queryByText(PANEL_CONTENT)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Toggle' }))
    expect(screen.getByText(PANEL_CONTENT)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Toggle' }))
    expect(screen.queryByText(PANEL_CONTENT)).toBeNull()
  })

  it('sets --collapsible-panel-height and --collapsible-panel-width CSS variables and merges user style', () => {
    render(() => (
      <Collapsible.Root defaultOpen>
        <Collapsible.Trigger>Toggle</Collapsible.Trigger>
        <Collapsible.Panel style={{ color: 'red' }}>{PANEL_CONTENT}</Collapsible.Panel>
      </Collapsible.Root>
    ))

    const panel = screen.getByText(PANEL_CONTENT)
    expect(panel.style.getPropertyValue(CollapsiblePanelCssVars.collapsiblePanelHeight)).toMatch(
      /^(auto|\d+px)$/,
    )
    expect(panel.style.getPropertyValue(CollapsiblePanelCssVars.collapsiblePanelWidth)).toMatch(
      /^(auto|\d+px)$/,
    )
    expect(panel.style.color).toBe('red')
  })

  it('preserves string inline style alongside CSS variables', () => {
    render(() => (
      <Collapsible.Root defaultOpen>
        <Collapsible.Panel style="background-color: blue">{PANEL_CONTENT}</Collapsible.Panel>
      </Collapsible.Root>
    ))

    const panel = screen.getByText(PANEL_CONTENT)
    expect(panel.style.backgroundColor).toBe('blue')
    expect(
      panel.style.getPropertyValue(CollapsiblePanelCssVars.collapsiblePanelHeight),
    ).toBeTruthy()
  })

  it('supports style callback receiving panel state', () => {
    render(() => (
      <Collapsible.Root>
        <Collapsible.Trigger>Toggle</Collapsible.Trigger>
        <Collapsible.Panel keepMounted style={(state) => ({ opacity: state.open ? '1' : '0' })}>
          {PANEL_CONTENT}
        </Collapsible.Panel>
      </Collapsible.Root>
    ))

    const panel = screen.getByText(PANEL_CONTENT)
    expect(panel.style.opacity).toBe('0')
    fireEvent.click(screen.getByRole('button', { name: 'Toggle' }))
    expect(panel.style.opacity).toBe('1')
  })

  it('supports class callback receiving panel state', () => {
    render(() => (
      <Collapsible.Root>
        <Collapsible.Trigger>Toggle</Collapsible.Trigger>
        <Collapsible.Panel keepMounted class={(state) => (state.open ? 'p-open' : 'p-closed')}>
          {PANEL_CONTENT}
        </Collapsible.Panel>
      </Collapsible.Root>
    ))

    const panel = screen.getByText(PANEL_CONTENT)
    expect(panel.classList.contains('p-closed')).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Toggle' }))
    expect(panel.classList.contains('p-open')).toBe(true)
  })

  it('supports render callback prop', () => {
    render(() => (
      <Collapsible.Root defaultOpen>
        <Collapsible.Panel
          render={(props, state) => <article {...props} data-custom-open={String(state.open)} />}
        >
          {PANEL_CONTENT}
        </Collapsible.Panel>
      </Collapsible.Root>
    ))

    const panel = screen.getByText(PANEL_CONTENT)
    expect(panel.tagName).toBe('ARTICLE')
    expect(panel.getAttribute('data-custom-open')).toBe('true')
  })

  it('forwards ref to the panel DOM element', () => {
    let refEl: HTMLDivElement | undefined
    render(() => (
      <Collapsible.Root defaultOpen>
        <Collapsible.Panel
          ref={(el) => {
            refEl = el
          }}
        >
          {PANEL_CONTENT}
        </Collapsible.Panel>
      </Collapsible.Root>
    ))

    expect(refEl).toBe(screen.getByText(PANEL_CONTENT))
  })

  it('applies data-disabled when root is disabled', () => {
    render(() => (
      <Collapsible.Root defaultOpen disabled>
        <Collapsible.Panel>{PANEL_CONTENT}</Collapsible.Panel>
      </Collapsible.Root>
    ))

    expect(screen.getByText(PANEL_CONTENT).hasAttribute('data-disabled')).toBe(true)
  })

  it('does not apply data-disabled when root is enabled', () => {
    render(() => (
      <Collapsible.Root defaultOpen>
        <Collapsible.Panel>{PANEL_CONTENT}</Collapsible.Panel>
      </Collapsible.Root>
    ))

    expect(screen.getByText(PANEL_CONTENT).hasAttribute('data-disabled')).toBe(false)
  })

  it('assigns a generated id when no id prop is provided', () => {
    render(() => (
      <Collapsible.Root defaultOpen>
        <Collapsible.Panel>{PANEL_CONTENT}</Collapsible.Panel>
      </Collapsible.Root>
    ))

    expect(screen.getByText(PANEL_CONTENT).id).toBeTruthy()
  })

  it('uses custom id prop when provided', () => {
    render(() => (
      <Collapsible.Root defaultOpen>
        <Collapsible.Panel id="my-collapsible-panel">{PANEL_CONTENT}</Collapsible.Panel>
      </Collapsible.Root>
    ))

    expect(screen.getByText(PANEL_CONTENT).id).toBe('my-collapsible-panel')
  })

  it('updates id reactively when id prop changes', () => {
    const [id, setId] = createSignal('panel-1')
    render(() => (
      <Collapsible.Root defaultOpen>
        <Collapsible.Trigger>Toggle</Collapsible.Trigger>
        <Collapsible.Panel id={id()}>{PANEL_CONTENT}</Collapsible.Panel>
      </Collapsible.Root>
    ))

    expect(screen.getByText(PANEL_CONTENT).id).toBe('panel-1')
    expect(screen.getByRole('button', { name: 'Toggle' }).getAttribute('aria-controls')).toBe(
      'panel-1',
    )

    setId('panel-2')
    flush()
    expect(screen.getByText(PANEL_CONTENT).id).toBe('panel-2')
    expect(screen.getByRole('button', { name: 'Toggle' }).getAttribute('aria-controls')).toBe(
      'panel-2',
    )
  })

  it('handles rapid open/close toggles cleanly', () => {
    render(() => (
      <Collapsible.Root>
        <Collapsible.Trigger>Toggle</Collapsible.Trigger>
        <Collapsible.Panel>{PANEL_CONTENT}</Collapsible.Panel>
      </Collapsible.Root>
    ))

    const trigger = screen.getByRole('button', { name: 'Toggle' })
    for (let i = 0; i < 4; i += 1) {
      fireEvent.click(trigger)
      expect(screen.getByText(PANEL_CONTENT)).toBeTruthy()
      fireEvent.click(trigger)
      expect(screen.queryByText(PANEL_CONTENT)).toBeNull()
    }
  })

  it('handles controlled rapid open/close transitions', () => {
    const [open, setOpen] = createSignal(false)
    render(() => (
      <Collapsible.Root open={open()}>
        <Collapsible.Panel>{PANEL_CONTENT}</Collapsible.Panel>
      </Collapsible.Root>
    ))

    setOpen(true)
    flush()
    expect(screen.getByText(PANEL_CONTENT)).toBeTruthy()

    setOpen(false)
    flush()
    expect(screen.queryByText(PANEL_CONTENT)).toBeNull()

    setOpen(true)
    flush()
    expect(screen.getByText(PANEL_CONTENT)).toBeTruthy()
  })

  it('does not have data-starting-style when initially open', () => {
    render(() => (
      <Collapsible.Root defaultOpen>
        <Collapsible.Panel>{PANEL_CONTENT}</Collapsible.Panel>
      </Collapsible.Root>
    ))

    expect(
      screen.getByText(PANEL_CONTENT).hasAttribute(CollapsiblePanelDataAttributes.startingStyle),
    ).toBe(false)
  })

  it('handles conditional mounting of panel inside an open root', () => {
    const [mounted, setMounted] = createSignal(false)
    render(() => (
      <Collapsible.Root defaultOpen>
        <Show when={mounted()}>
          <Collapsible.Panel>{PANEL_CONTENT}</Collapsible.Panel>
        </Show>
      </Collapsible.Root>
    ))

    expect(screen.queryByText(PANEL_CONTENT)).toBeNull()
    setMounted(true)
    flush()
    expect(screen.getByText(PANEL_CONTENT)).toBeTruthy()
    expect(screen.getByText(PANEL_CONTENT).hasAttribute(CollapsiblePanelDataAttributes.open)).toBe(
      true,
    )
  })

  it('finishes closing cleanly when unmounted mid-close', () => {
    const [open, setOpen] = createSignal(true)
    const [show, setShow] = createSignal(true)
    render(() => (
      <Collapsible.Root open={open()}>
        <Show when={show()}>
          <Collapsible.Panel>{PANEL_CONTENT}</Collapsible.Panel>
        </Show>
      </Collapsible.Root>
    ))

    setOpen(false)
    setShow(false)
    flush()
    expect(screen.queryByText(PANEL_CONTENT)).toBeNull()
  })

  it('forwards arbitrary HTML attributes to panel', () => {
    render(() => (
      <Collapsible.Root defaultOpen>
        <Collapsible.Panel role="region" aria-label="Details" data-extra="123">
          {PANEL_CONTENT}
        </Collapsible.Panel>
      </Collapsible.Root>
    ))

    const panel = screen.getByRole('region', { name: 'Details' })
    expect(panel.getAttribute('data-extra')).toBe('123')
  })

  describe('prop: keepMounted', () => {
    it('does not unmount the panel when true', () => {
      render(() => (
        <Collapsible.Root>
          <Collapsible.Trigger>Toggle</Collapsible.Trigger>
          <Collapsible.Panel keepMounted>{PANEL_CONTENT}</Collapsible.Panel>
        </Collapsible.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      const panel = screen.getByText(PANEL_CONTENT)

      expect(panel.hasAttribute('hidden')).toBe(true)
      expect(panel.hasAttribute(CollapsiblePanelDataAttributes.closed)).toBe(true)
      expect(panel.hasAttribute(CollapsiblePanelDataAttributes.open)).toBe(false)

      fireEvent.click(trigger)
      expect(panel.hasAttribute('hidden')).toBe(false)
      expect(panel.hasAttribute(CollapsiblePanelDataAttributes.open)).toBe(true)
      expect(panel.hasAttribute(CollapsiblePanelDataAttributes.closed)).toBe(false)

      fireEvent.click(trigger)
      expect(panel.hasAttribute('hidden')).toBe(true)
      expect(panel.hasAttribute(CollapsiblePanelDataAttributes.closed)).toBe(true)
    })

    it('preserves child DOM state while hidden when keepMounted is true', () => {
      render(() => (
        <Collapsible.Root defaultOpen>
          <Collapsible.Trigger>Toggle</Collapsible.Trigger>
          <Collapsible.Panel keepMounted>
            <input data-testid="inner-input" />
          </Collapsible.Panel>
        </Collapsible.Root>
      ))

      const input = screen.getByTestId('inner-input') as HTMLInputElement
      input.value = 'preserved'

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      fireEvent.click(trigger)
      fireEvent.click(trigger)

      expect((screen.getByTestId('inner-input') as HTMLInputElement).value).toBe('preserved')
    })

    it('unmounts when keepMounted changes from true to false while closed', () => {
      const [keep, setKeep] = createSignal(true)
      render(() => (
        <Collapsible.Root>
          <Collapsible.Panel keepMounted={keep()}>{PANEL_CONTENT}</Collapsible.Panel>
        </Collapsible.Root>
      ))

      expect(screen.getByText(PANEL_CONTENT)).toBeTruthy()
      setKeep(false)
      flush()
      expect(screen.queryByText(PANEL_CONTENT)).toBeNull()
    })

    it('mounts hidden when keepMounted changes from false to true while closed', () => {
      const [keep, setKeep] = createSignal(false)
      render(() => (
        <Collapsible.Root>
          <Collapsible.Panel keepMounted={keep()}>{PANEL_CONTENT}</Collapsible.Panel>
        </Collapsible.Root>
      ))

      expect(screen.queryByText(PANEL_CONTENT)).toBeNull()
      setKeep(true)
      flush()
      const panel = screen.getByText(PANEL_CONTENT)
      expect(panel.hasAttribute('hidden')).toBe(true)
    })

    it('keeps aria-controls linked on trigger when keepMounted is true', () => {
      render(() => (
        <Collapsible.Root>
          <Collapsible.Trigger>Toggle</Collapsible.Trigger>
          <Collapsible.Panel id="kept-panel" keepMounted>
            {PANEL_CONTENT}
          </Collapsible.Panel>
        </Collapsible.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      expect(trigger.getAttribute('aria-controls')).toBe('kept-panel')
      fireEvent.click(trigger)
      expect(trigger.getAttribute('aria-controls')).toBe('kept-panel')
    })

    it('updates data-open and data-closed cleanly across multiple cycles', () => {
      render(() => (
        <Collapsible.Root>
          <Collapsible.Trigger>Toggle</Collapsible.Trigger>
          <Collapsible.Panel keepMounted>{PANEL_CONTENT}</Collapsible.Panel>
        </Collapsible.Root>
      ))

      const trigger = screen.getByRole('button', { name: 'Toggle' })
      const panel = screen.getByText(PANEL_CONTENT)

      fireEvent.click(trigger)
      expect(panel.hasAttribute(CollapsiblePanelDataAttributes.open)).toBe(true)
      fireEvent.click(trigger)
      expect(panel.hasAttribute(CollapsiblePanelDataAttributes.closed)).toBe(true)
      fireEvent.click(trigger)
      expect(panel.hasAttribute(CollapsiblePanelDataAttributes.open)).toBe(true)
    })
  })

  describe('prop: hiddenUntilFound', () => {
    it('uses hidden="until-found" when closed', () => {
      render(() => (
        <Collapsible.Root>
          <Collapsible.Panel hiddenUntilFound>{PANEL_CONTENT}</Collapsible.Panel>
        </Collapsible.Root>
      ))

      expect(screen.getByText(PANEL_CONTENT).getAttribute('hidden')).toBe('until-found')
    })

    it('opens on beforematch event and calls onOpenChange with REASONS.none', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <Collapsible.Root onOpenChange={onOpenChange}>
          <Collapsible.Trigger>Toggle</Collapsible.Trigger>
          <Collapsible.Panel hiddenUntilFound>{PANEL_CONTENT}</Collapsible.Panel>
        </Collapsible.Root>
      ))

      const panel = screen.getByText(PANEL_CONTENT)
      fireEvent(panel, new Event('beforematch', { bubbles: true, cancelable: false }))

      expect(onOpenChange).toHaveBeenCalledTimes(1)
      expect(onOpenChange.mock.calls[0]?.[0]).toBe(true)
      expect(onOpenChange.mock.calls[0]?.[1]?.reason).toBe(REASONS.none)
      expect(panel.hasAttribute('hidden')).toBe(false)
      expect(panel.hasAttribute(CollapsiblePanelDataAttributes.open)).toBe(true)
    })

    it('overrides keepMounted={false} so panel stays mounted with until-found', () => {
      render(() => (
        <Collapsible.Root>
          <Collapsible.Panel hiddenUntilFound keepMounted={false}>
            {PANEL_CONTENT}
          </Collapsible.Panel>
        </Collapsible.Root>
      ))

      const panel = screen.getByText(PANEL_CONTENT)
      expect(panel.getAttribute('hidden')).toBe('until-found')
    })

    it('restores hidden="until-found" after closing a panel opened by beforematch', () => {
      render(() => (
        <Collapsible.Root>
          <Collapsible.Trigger>Toggle</Collapsible.Trigger>
          <Collapsible.Panel hiddenUntilFound>{PANEL_CONTENT}</Collapsible.Panel>
        </Collapsible.Root>
      ))

      const panel = screen.getByText(PANEL_CONTENT)
      fireEvent(panel, new Event('beforematch', { bubbles: true }))
      expect(panel.hasAttribute('hidden')).toBe(false)

      fireEvent.click(screen.getByRole('button', { name: 'Toggle' }))
      expect(panel.getAttribute('hidden')).toBe('until-found')
    })

    it('does not open when beforematch is canceled via onOpenChange', () => {
      render(() => (
        <Collapsible.Root
          onOpenChange={(_open, details) => {
            details.cancel()
          }}
        >
          <Collapsible.Panel hiddenUntilFound>{PANEL_CONTENT}</Collapsible.Panel>
        </Collapsible.Root>
      ))

      const panel = screen.getByText(PANEL_CONTENT)
      fireEvent(panel, new Event('beforematch', { bubbles: true }))
      expect(panel.getAttribute('hidden')).toBe('until-found')
      expect(panel.hasAttribute(CollapsiblePanelDataAttributes.closed)).toBe(true)
    })

    it('does not open on beforematch when root is disabled', () => {
      const onOpenChange = vi.fn<(...args: Array<any>) => any>()
      render(() => (
        <Collapsible.Root disabled onOpenChange={onOpenChange}>
          <Collapsible.Panel hiddenUntilFound>{PANEL_CONTENT}</Collapsible.Panel>
        </Collapsible.Root>
      ))

      const panel = screen.getByText(PANEL_CONTENT)
      fireEvent(panel, new Event('beforematch', { bubbles: true }))
      expect(panel.getAttribute('hidden')).toBe('until-found')
    })

    it('removes hidden attribute when initially open with hiddenUntilFound', () => {
      render(() => (
        <Collapsible.Root defaultOpen>
          <Collapsible.Panel hiddenUntilFound>{PANEL_CONTENT}</Collapsible.Panel>
        </Collapsible.Root>
      ))

      expect(screen.getByText(PANEL_CONTENT).hasAttribute('hidden')).toBe(false)
    })

    it('allows normal trigger toggle after a beforematch open and close', () => {
      render(() => (
        <Collapsible.Root>
          <Collapsible.Trigger>Toggle</Collapsible.Trigger>
          <Collapsible.Panel hiddenUntilFound>{PANEL_CONTENT}</Collapsible.Panel>
        </Collapsible.Root>
      ))

      const panel = screen.getByText(PANEL_CONTENT)
      const trigger = screen.getByRole('button', { name: 'Toggle' })

      fireEvent(panel, new Event('beforematch', { bubbles: true }))
      expect(panel.hasAttribute(CollapsiblePanelDataAttributes.open)).toBe(true)

      fireEvent.click(trigger)
      expect(panel.getAttribute('hidden')).toBe('until-found')

      fireEvent.click(trigger)
      expect(panel.hasAttribute('hidden')).toBe(false)
      expect(panel.hasAttribute(CollapsiblePanelDataAttributes.open)).toBe(true)
    })
  })

  it('preserves measured height when starting transitions to idle after restoring layout styles', () => {
    const rafCallbacks: Array<FrameRequestCallback> = []
    const rafSpy = vi
      .spyOn(globalThis, 'requestAnimationFrame')
      .mockImplementation((cb: FrameRequestCallback) => {
        rafCallbacks.push(cb)
        return rafCallbacks.length
      })
    const cafSpy = vi.spyOn(globalThis, 'cancelAnimationFrame').mockImplementation(() => {})
    const scrollHeightSpy = vi
      .spyOn(HTMLElement.prototype, 'scrollHeight', 'get')
      .mockImplementation(function (this: HTMLElement) {
        // Simulates a `flex-col justify-end` panel at height 0: scrollHeight is only
        // non-zero while `resetLayoutStyles` overrides `justify-content: initial`.
        return this.style.getPropertyValue('justify-content') === 'initial' ? 84 : 0
      })

    try {
      render(() => (
        <Collapsible.Root>
          <Collapsible.Trigger>Toggle</Collapsible.Trigger>
          <Collapsible.Panel>{PANEL_CONTENT}</Collapsible.Panel>
        </Collapsible.Root>
      ))

      fireEvent.click(screen.getByRole('button', { name: 'Toggle' }))
      const panel = screen.getByText(PANEL_CONTENT)
      expect(panel.style.getPropertyValue(CollapsiblePanelCssVars.collapsiblePanelHeight)).toBe(
        '84px',
      )

      const pending = rafCallbacks.splice(0)
      for (const cb of pending) {
        cb(16)
      }
      flush()

      expect(panel.hasAttribute(CollapsiblePanelDataAttributes.startingStyle)).toBe(false)
      expect(panel.style.getPropertyValue(CollapsiblePanelCssVars.collapsiblePanelHeight)).toBe(
        '84px',
      )
    } finally {
      scrollHeightSpy.mockRestore()
      rafSpy.mockRestore()
      cafSpy.mockRestore()
    }
  })
})
