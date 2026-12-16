import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { describe, expect, it } from 'vitest'

import { DirectionProvider } from '../../direction-provider'
import type { TextDirection } from '../../internals/direction-context'
import type { Orientation } from '../../internals/types'
import {
  Toolbar,
  ToolbarButtonDataAttributes,
  ToolbarGroupDataAttributes,
  ToolbarInputDataAttributes,
  ToolbarRootDataAttributes,
  ToolbarSeparatorDataAttributes,
} from '../index'

import { useToolbarRootContext } from './ToolbarRootContext'

describe('<Toolbar.Root />', () => {
  it('renders role="toolbar", default orientation attributes, and forwards ref', () => {
    let capturedRef: HTMLDivElement | undefined

    render(() => (
      <Toolbar.Root
        ref={(el) => {
          capturedRef = el
        }}
      >
        <Toolbar.Button>Action</Toolbar.Button>
      </Toolbar.Root>
    ))

    const toolbar = screen.getByRole('toolbar')
    expect(toolbar.tagName).toBe('DIV')
    expect(toolbar.getAttribute('aria-orientation')).toBe('horizontal')
    expect(toolbar.getAttribute(ToolbarRootDataAttributes.orientation)).toBe('horizontal')
    expect(toolbar.hasAttribute(ToolbarRootDataAttributes.disabled)).toBe(false)
    expect(capturedRef).toBe(toolbar)
  })

  describe('context', () => {
    function OptionalToolbarConsumer() {
      const context = useToolbarRootContext(true)
      return <span>{context ? context.orientation() : 'outside'}</span>
    }

    it('allows optional consumers both outside and inside a toolbar', () => {
      render(() => (
        <div>
          <OptionalToolbarConsumer />
          <Toolbar.Root orientation="vertical">
            <OptionalToolbarConsumer />
          </Toolbar.Root>
        </div>
      ))

      expect(screen.getByText('outside')).toBeTruthy()
      expect(screen.getByText('vertical')).toBeTruthy()
    })
  })

  describe('keyboard navigation', () => {
    it.each<{
      direction: TextDirection
      orientation: Orientation
      nextKey: string
      prevKey: string
    }>([
      { direction: 'ltr', orientation: 'horizontal', nextKey: 'ArrowRight', prevKey: 'ArrowLeft' },
      { direction: 'ltr', orientation: 'vertical', nextKey: 'ArrowDown', prevKey: 'ArrowUp' },
      { direction: 'rtl', orientation: 'horizontal', nextKey: 'ArrowLeft', prevKey: 'ArrowRight' },
      { direction: 'rtl', orientation: 'vertical', nextKey: 'ArrowDown', prevKey: 'ArrowUp' },
    ])(
      'navigates across buttons, links, groups, and inputs ($direction, $orientation)',
      ({ direction, orientation, nextKey, prevKey }) => {
        render(() => (
          <DirectionProvider direction={direction}>
            <Toolbar.Root dir={direction} orientation={orientation}>
              <Toolbar.Button>Button 1</Toolbar.Button>
              <Toolbar.Link href="https://base-ui.com">Link</Toolbar.Link>
              <Toolbar.Group>
                <Toolbar.Button>Grouped 1</Toolbar.Button>
                <Toolbar.Button>Grouped 2</Toolbar.Button>
              </Toolbar.Group>
              <Toolbar.Input defaultValue="" />
            </Toolbar.Root>
          </DirectionProvider>
        ))

        const [button1, groupedButton1, groupedButton2] = screen.getAllByRole('button')
        const link = screen.getByRole('link', { name: 'Link' })
        const input = screen.getByRole('textbox')

        expect(button1?.getAttribute('tabindex')).toBe('0')
        expect(link.getAttribute('tabindex')).toBe('-1')
        expect(groupedButton1?.getAttribute('tabindex')).toBe('-1')
        expect(groupedButton2?.getAttribute('tabindex')).toBe('-1')
        expect(input.getAttribute('tabindex')).toBe('-1')

        button1!.focus()
        expect(document.activeElement).toBe(button1)

        fireEvent.keyDown(button1!, { key: nextKey })
        expect(document.activeElement).toBe(link)

        fireEvent.keyDown(link, { key: nextKey })
        expect(document.activeElement).toBe(groupedButton1)

        fireEvent.keyDown(groupedButton1!, { key: nextKey })
        expect(document.activeElement).toBe(groupedButton2)

        fireEvent.keyDown(groupedButton2!, { key: nextKey })
        expect(document.activeElement).toBe(input)

        // Loop back to the beginning
        fireEvent.keyDown(input, { key: nextKey })
        expect(document.activeElement).toBe(button1)

        fireEvent.keyDown(button1!, { key: prevKey })
        expect(document.activeElement).toBe(input)

        fireEvent.keyDown(input, { key: prevKey })
        expect(document.activeElement).toBe(groupedButton2)
      },
    )

    it('does not wrap focus when loopFocus is false', () => {
      render(() => (
        <Toolbar.Root loopFocus={false}>
          <Toolbar.Button data-testid="first">First</Toolbar.Button>
          <Toolbar.Button data-testid="last">Last</Toolbar.Button>
        </Toolbar.Root>
      ))

      const first = screen.getByTestId('first')
      const last = screen.getByTestId('last')

      first.focus()
      expect(document.activeElement).toBe(first)

      fireEvent.keyDown(first, { key: 'ArrowLeft' })
      expect(document.activeElement).toBe(first)

      fireEvent.keyDown(first, { key: 'ArrowRight' })
      expect(document.activeElement).toBe(last)

      fireEvent.keyDown(last, { key: 'ArrowRight' })
      expect(document.activeElement).toBe(last)
    })
  })

  describe('prop: disabled', () => {
    it('disables all toolbar items except links', () => {
      render(() => (
        <Toolbar.Root disabled>
          <Toolbar.Button>One</Toolbar.Button>
          <Toolbar.Link href="https://base-ui.com">Link</Toolbar.Link>
          <Toolbar.Input defaultValue="" />
          <Toolbar.Group>
            <Toolbar.Button>Two</Toolbar.Button>
            <Toolbar.Link href="https://base-ui.com">Link</Toolbar.Link>
            <Toolbar.Input defaultValue="" />
          </Toolbar.Group>
        </Toolbar.Root>
      ))

      const toolbar = screen.getByRole('toolbar')
      expect(toolbar.hasAttribute(ToolbarRootDataAttributes.disabled)).toBe(true)

      for (const item of [...screen.getAllByRole('button'), ...screen.getAllByRole('textbox')]) {
        expect(item.getAttribute('aria-disabled')).toBe('true')
        expect(item.hasAttribute(ToolbarButtonDataAttributes.disabled)).toBe(true)
      }

      expect(screen.getByRole('group').hasAttribute(ToolbarGroupDataAttributes.disabled)).toBe(true)

      for (const link of screen.getAllByRole('link')) {
        expect(link.hasAttribute('data-disabled')).toBe(false)
        expect(link.hasAttribute('aria-disabled')).toBe(false)
      }
    })
  })

  describe('prop: focusableWhenDisabled', () => {
    function expectFocusedWhenDisabled(element: Element) {
      expect(element.hasAttribute('data-disabled')).toBe(true)
      expect(element.getAttribute('aria-disabled')).toBe('true')
      expect(document.activeElement).toBe(element)
    }

    it('keeps disabled toolbar items focusable in roving focus by default', () => {
      render(() => (
        <Toolbar.Root>
          <Toolbar.Button disabled>One</Toolbar.Button>
          <Toolbar.Group>
            <Toolbar.Button disabled>Two</Toolbar.Button>
            <Toolbar.Button disabled>Three</Toolbar.Button>
          </Toolbar.Group>
          <Toolbar.Input defaultValue="" disabled />
        </Toolbar.Root>
      ))

      const input = screen.getByRole('textbox')
      const buttons = screen.getAllByRole('button')
      for (const item of [input, ...buttons]) {
        expect(item.hasAttribute('disabled')).toBe(false)
      }

      const [button1, groupedButton1, groupedButton2] = buttons

      button1!.focus()
      expectFocusedWhenDisabled(button1!)

      fireEvent.keyDown(button1!, { key: 'ArrowRight' })
      expectFocusedWhenDisabled(groupedButton1!)

      fireEvent.keyDown(groupedButton1!, { key: 'ArrowRight' })
      expectFocusedWhenDisabled(groupedButton2!)

      fireEvent.keyDown(groupedButton2!, { key: 'ArrowRight' })
      expectFocusedWhenDisabled(input)

      fireEvent.keyDown(input, { key: 'ArrowRight' })
      expectFocusedWhenDisabled(button1!)
      expect(button1?.getAttribute('tabindex')).toBe('0')

      fireEvent.keyDown(button1!, { key: 'ArrowLeft' })
      expectFocusedWhenDisabled(input)

      fireEvent.keyDown(input, { key: 'ArrowLeft' })
      expectFocusedWhenDisabled(groupedButton2!)
    })

    it('skips individually non-focusable disabled items', () => {
      render(() => (
        <Toolbar.Root>
          <Toolbar.Button disabled>One</Toolbar.Button>
          <Toolbar.Group>
            <Toolbar.Button disabled>Two</Toolbar.Button>
            <Toolbar.Button disabled focusableWhenDisabled={false}>
              Three
            </Toolbar.Button>
          </Toolbar.Group>
          <Toolbar.Input defaultValue="" disabled />
        </Toolbar.Root>
      ))

      const input = screen.getByRole('textbox')
      const buttons = screen.getAllByRole('button')
      const [button1, groupedButton1, groupedButton2] = buttons

      expect(groupedButton2?.hasAttribute('disabled')).toBe(true)
      expect(groupedButton2?.hasAttribute(ToolbarButtonDataAttributes.focusable)).toBe(false)
      expect(input.hasAttribute(ToolbarInputDataAttributes.focusable)).toBe(true)

      button1!.focus()
      expectFocusedWhenDisabled(button1!)

      fireEvent.keyDown(button1!, { key: 'ArrowRight' })
      expectFocusedWhenDisabled(groupedButton1!)

      fireEvent.keyDown(groupedButton1!, { key: 'ArrowRight' })
      expectFocusedWhenDisabled(input)

      fireEvent.keyDown(input, { key: 'ArrowRight' })
      expectFocusedWhenDisabled(button1!)

      fireEvent.keyDown(button1!, { key: 'ArrowLeft' })
      expectFocusedWhenDisabled(input)

      fireEvent.keyDown(input, { key: 'ArrowLeft' })
      expectFocusedWhenDisabled(groupedButton1!)
    })

    it('moves the initial tab stop off a disabled, non-focusable first item', () => {
      render(() => (
        <Toolbar.Root>
          <Toolbar.Button disabled focusableWhenDisabled={false}>
            One
          </Toolbar.Button>
          <Toolbar.Button>Two</Toolbar.Button>
          <Toolbar.Button>Three</Toolbar.Button>
        </Toolbar.Root>
      ))

      const [button1, button2, button3] = screen.getAllByRole('button')
      expect(button1?.hasAttribute('disabled')).toBe(true)
      expect(button1?.getAttribute('tabindex')).not.toBe('0')
      expect(button2?.getAttribute('tabindex')).toBe('0')

      button2!.focus()
      fireEvent.keyDown(button2!, { key: 'ArrowRight' })
      expect(document.activeElement).toBe(button3)

      fireEvent.keyDown(button3!, { key: 'ArrowRight' })
      expect(document.activeElement).toBe(button2)
    })

    it('keeps an enabled item with focusableWhenDisabled={false} navigable', () => {
      render(() => (
        <Toolbar.Root>
          <Toolbar.Button>One</Toolbar.Button>
          <Toolbar.Button focusableWhenDisabled={false}>Two</Toolbar.Button>
          <Toolbar.Button>Three</Toolbar.Button>
        </Toolbar.Root>
      ))

      const [button1, button2, button3] = screen.getAllByRole('button')
      expect(button2?.hasAttribute('disabled')).toBe(false)

      button1!.focus()
      fireEvent.keyDown(button1!, { key: 'ArrowRight' })
      expect(document.activeElement).toBe(button2)

      fireEvent.keyDown(button2!, { key: 'ArrowRight' })
      expect(document.activeElement).toBe(button3)
    })

    it('skips a disabled Toolbar.Input with focusableWhenDisabled={false}', () => {
      render(() => (
        <Toolbar.Root>
          <Toolbar.Button>One</Toolbar.Button>
          <Toolbar.Input defaultValue="" disabled focusableWhenDisabled={false} />
          <Toolbar.Button>Two</Toolbar.Button>
        </Toolbar.Root>
      ))

      const [button1, button2] = screen.getAllByRole('button')
      const input = screen.getByRole('textbox')

      button1!.focus()
      fireEvent.keyDown(button1!, { key: 'ArrowRight' })
      expect(document.activeElement).not.toBe(input)
      expect(document.activeElement).toBe(button2)
    })
  })

  describe('<Toolbar.Separator />', () => {
    it.each([
      ['horizontal', 'vertical'],
      ['vertical', 'horizontal'],
    ] as const)(
      'uses a %s separator in a %s toolbar',
      (separatorOrientation, toolbarOrientation) => {
        let capturedRef: HTMLDivElement | undefined

        render(() => (
          <Toolbar.Root orientation={toolbarOrientation}>
            <Toolbar.Separator
              ref={(el) => {
                capturedRef = el
              }}
            />
          </Toolbar.Root>
        ))

        const separator = screen.getByRole('separator')
        expect(separator.getAttribute('aria-orientation')).toBe(separatorOrientation)
        expect(separator.getAttribute(ToolbarSeparatorDataAttributes.orientation)).toBe(
          separatorOrientation,
        )
        expect(capturedRef).toBe(separator)
      },
    )

    it('allows its orientation to be overridden', () => {
      render(() => (
        <Toolbar.Root orientation="horizontal">
          <Toolbar.Separator orientation="horizontal" />
        </Toolbar.Root>
      ))

      const separator = screen.getByRole('separator')
      expect(separator.getAttribute('aria-orientation')).toBe('horizontal')
      expect(separator.getAttribute(ToolbarSeparatorDataAttributes.orientation)).toBe('horizontal')
    })

    it('throws a descriptive error when rendered outside Toolbar.Root', () => {
      expect(() => render(() => <Toolbar.Separator />)).toThrow(
        'brace-ui: ToolbarRootContext is missing. Ensure it is rendered within <ToolbarRootProvider>.',
      )
    })
  })

  describe('prop: render, class, style', () => {
    it('passes reactive state to functional class, style, and render', () => {
      const [disabled, setDisabled] = createSignal(false)
      const [orientation, setOrientation] = createSignal<Orientation>('horizontal')

      render(() => (
        <Toolbar.Root
          disabled={disabled()}
          orientation={orientation()}
          class={(state) => ['tb', { 'is-disabled': state.disabled }]}
          style={(state) => ({ gap: state.orientation === 'vertical' ? '8px' : '4px' })}
          render={(props, state) => (
            <section
              {...props}
              data-state-disabled={String(state.disabled)}
              data-state-orient={state.orientation}
            />
          )}
        />
      ))

      const toolbar = screen.getByRole('toolbar')
      expect(toolbar.tagName).toBe('SECTION')
      expect(toolbar.classList.contains('tb')).toBe(true)
      expect(toolbar.classList.contains('is-disabled')).toBe(false)
      expect(toolbar.style.gap).toBe('4px')
      expect(toolbar.getAttribute('data-state-disabled')).toBe('false')
      expect(toolbar.getAttribute('data-state-orient')).toBe('horizontal')

      setDisabled(true)
      setOrientation('vertical')
      flush()

      expect(toolbar.classList.contains('is-disabled')).toBe(true)
      expect(toolbar.style.gap).toBe('8px')
      expect(toolbar.getAttribute('data-state-disabled')).toBe('true')
      expect(toolbar.getAttribute('data-state-orient')).toBe('vertical')
    })
  })
})
