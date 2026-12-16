import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { describe, expect, it } from 'vitest'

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
})
