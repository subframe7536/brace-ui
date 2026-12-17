import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { describe, expect, it } from 'vitest'

import { wrapBaseUIHandler } from '../internals/events'
import type { Orientation } from '../internals/types'

import { Separator, SeparatorDataAttributes } from './index'

describe('<Separator />', () => {
  it('renders a div with the `separator` role and default horizontal orientation', () => {
    render(() => <Separator />)

    const separator = screen.getByRole('separator')
    expect(separator.tagName).toBe('DIV')
    expect(separator.getAttribute('aria-orientation')).toBe('horizontal')
    expect(separator.getAttribute(SeparatorDataAttributes.orientation)).toBe('horizontal')
  })

  describe('prop: orientation', () => {
    it.each([{ orientation: 'horizontal' }, { orientation: 'vertical' }] as const)(
      'sets aria-orientation and data-orientation to "$orientation"',
      ({ orientation }) => {
        render(() => <Separator orientation={orientation} />)

        const separator = screen.getByRole('separator')
        expect(separator.getAttribute('aria-orientation')).toBe(orientation)
        expect(separator.getAttribute(SeparatorDataAttributes.orientation)).toBe(orientation)
      },
    )

    it('updates orientation reactively', () => {
      const [orientation, setOrientation] = createSignal<Orientation>('horizontal')

      render(() => <Separator orientation={orientation()} />)

      const separator = screen.getByRole('separator')
      expect(separator.getAttribute('aria-orientation')).toBe('horizontal')
      expect(separator.getAttribute(SeparatorDataAttributes.orientation)).toBe('horizontal')

      setOrientation('vertical')
      flush()

      expect(separator.getAttribute('aria-orientation')).toBe('vertical')
      expect(separator.getAttribute(SeparatorDataAttributes.orientation)).toBe('vertical')
    })
  })

  describe('prop: render, class, style, ref', () => {
    it('supports function render prop receiving props and state', () => {
      render(() => (
        <Separator
          orientation="vertical"
          render={(props, state) => <span {...props} data-custom-state={state.orientation} />}
        />
      ))

      const separator = screen.getByRole('separator')
      expect(separator.tagName).toBe('SPAN')
      expect(separator.getAttribute('data-custom-state')).toBe('vertical')
      expect(separator.getAttribute('aria-orientation')).toBe('vertical')
    })

    it('supports functional class, Solid 2 class object/array, functional style, and ref', () => {
      const [orientation, setOrientation] = createSignal<Orientation>('horizontal')
      let capturedRef: HTMLDivElement | undefined

      render(() => (
        <Separator
          orientation={orientation()}
          ref={(el) => {
            capturedRef = el
          }}
          class={(state) => ['sep', { 'is-vertical': state.orientation === 'vertical' }]}
          style={(state) => ({
            width: state.orientation === 'horizontal' ? '100%' : '1px',
          })}
        />
      ))

      const separator = screen.getByRole('separator')
      expect(capturedRef).toBe(separator)
      expect(separator.classList.contains('sep')).toBe(true)
      expect(separator.classList.contains('is-vertical')).toBe(false)
      expect(separator.style.width).toBe('100%')

      setOrientation('vertical')
      flush()

      expect(separator.classList.contains('is-vertical')).toBe(true)
      expect(separator.style.width).toBe('1px')
    })
  })
})

describe('audit regression B5: pass-through handler contract', () => {
  it('attaches preventBaseUIHandler on single pass-through handlers and Solid bound tuples', () => {
    let singleSawGuard = false
    let tupleSawGuard = false
    let tupleData = ''

    const onTupleClick = (data: string, event: { preventBaseUIHandler?: () => void }) => {
      tupleData = data
      tupleSawGuard = typeof event.preventBaseUIHandler === 'function'
      event.preventBaseUIHandler?.()
    }

    render(() => (
      <>
        <Separator
          data-testid="sep-single"
          onClick={(e) => {
            singleSawGuard = typeof e.preventBaseUIHandler === 'function'
            e.preventBaseUIHandler()
          }}
        />
        <Separator data-testid="sep-tuple" onClick={[onTupleClick, 'payload'] as never} />
      </>
    ))

    fireEvent.click(screen.getByTestId('sep-single'))
    fireEvent.click(screen.getByTestId('sep-tuple'))

    expect(singleSawGuard).toBe(true)
    expect(tupleSawGuard).toBe(true)
    expect(tupleData).toBe('payload')
  })

  it('attaches preventBaseUIHandler on cross-realm iframe events, preserves native method receivers, and ignores custom payloads', () => {
    const iframe = document.createElement('iframe')
    document.body.append(iframe)
    try {
      const iframeWin = iframe.contentWindow! as Window & {
        MouseEvent: typeof MouseEvent
        Event: typeof Event
      }
      const iframeDoc = iframe.contentDocument!
      const target = iframeDoc.createElement('div')
      iframeDoc.body.append(target)

      let singleSawGuard = false
      let singleDefaultPrevented = false
      let tupleSawGuard = false
      let tupleDefaultPrevented = false
      let customSawGuard = true

      const wrappedSingle = wrapBaseUIHandler(
        (e: MouseEvent & { preventBaseUIHandler?: () => void }) => {
          singleSawGuard = typeof e.preventBaseUIHandler === 'function'
          e.preventDefault()
          singleDefaultPrevented = e.defaultPrevented
          e.preventBaseUIHandler?.()
        },
      ) as (e: unknown) => void

      const wrappedTuple = wrapBaseUIHandler([
        (_data: string, e: MouseEvent & { preventBaseUIHandler?: () => void }) => {
          tupleSawGuard = typeof e.preventBaseUIHandler === 'function'
          e.preventDefault()
          tupleDefaultPrevented = e.defaultPrevented
          e.preventBaseUIHandler?.()
        },
        'tag',
      ]) as [(data: string, e: unknown) => void, string]

      const singleEv = new iframeWin.MouseEvent('click', { bubbles: true, cancelable: true })
      const tupleEv = new iframeWin.MouseEvent('click', { bubbles: true, cancelable: true })
      expect(singleEv instanceof Event).toBe(false)
      expect(singleEv instanceof iframeWin.Event).toBe(true)

      target.addEventListener('click', (e) => wrappedSingle(e), { once: true })
      target.dispatchEvent(singleEv)
      target.addEventListener('click', (e) => wrappedTuple[0](wrappedTuple[1], e), { once: true })
      target.dispatchEvent(tupleEv)

      expect(singleSawGuard).toBe(true)
      expect(singleDefaultPrevented).toBe(true)
      expect(tupleSawGuard).toBe(true)
      expect(tupleDefaultPrevented).toBe(true)

      // Negative control: plain custom payload object must NOT be mutated with preventBaseUIHandler
      const wrappedCustom = wrapBaseUIHandler((payload: Record<string, unknown>) => {
        customSawGuard = 'preventBaseUIHandler' in payload
      }) as (p: unknown) => void
      const customPayload = { type: 'click', preventDefault() {}, stopPropagation() {} }
      wrappedCustom(customPayload)
      expect(customSawGuard).toBe(false)
      expect('preventBaseUIHandler' in customPayload).toBe(false)
    } finally {
      iframe.remove()
    }
  })
})
