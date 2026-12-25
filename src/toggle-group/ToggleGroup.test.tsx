import { fireEvent, render, screen } from '@solidjs/testing-library'
import { For, createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { DirectionProvider } from '../direction-provider'
import { REASONS } from '../internals/reasons'
import { Toggle } from '../toggle'
import { Toolbar } from '../toolbar'

import { ToggleGroup, ToggleGroupDataAttributes } from './index'

describe('<ToggleGroup />', () => {
  it('renders role="group", default data attributes, no aria-orientation, and forwards ref', () => {
    let capturedRef: HTMLDivElement | undefined

    render(() => (
      <ToggleGroup
        aria-label="Alignment"
        ref={(el) => {
          capturedRef = el
        }}
      >
        <Toggle value="left">Left</Toggle>
        <Toggle value="right">Right</Toggle>
      </ToggleGroup>
    ))

    const group = screen.getByRole('group', { name: 'Alignment' })
    expect(group.tagName).toBe('DIV')
    expect(group.getAttribute(ToggleGroupDataAttributes.orientation)).toBe('horizontal')
    expect(group.hasAttribute('aria-orientation')).toBe(false)
    expect(group.hasAttribute(ToggleGroupDataAttributes.disabled)).toBe(false)
    expect(group.hasAttribute(ToggleGroupDataAttributes.multiple)).toBe(false)
    expect(capturedRef).toBe(group)
  })

  describe('uncontrolled', () => {
    it('toggles pressed state across items', () => {
      render(() => (
        <ToggleGroup>
          <Toggle value="one">One</Toggle>
          <Toggle value="two">Two</Toggle>
        </ToggleGroup>
      ))

      const [button1, button2] = screen.getAllByRole('button')
      expect(button1?.getAttribute('aria-pressed')).toBe('false')
      expect(button2?.getAttribute('aria-pressed')).toBe('false')

      fireEvent.click(button1!)
      flush()
      expect(button1?.getAttribute('aria-pressed')).toBe('true')
      expect(button1?.hasAttribute('data-pressed')).toBe(true)
      expect(button2?.getAttribute('aria-pressed')).toBe('false')

      fireEvent.click(button2!)
      flush()
      expect(button2?.getAttribute('aria-pressed')).toBe('true')
      expect(button2?.hasAttribute('data-pressed')).toBe(true)
      expect(button1?.getAttribute('aria-pressed')).toBe('false')
    })

    it('prop: defaultValue initializes and allows unpressing', () => {
      render(() => (
        <ToggleGroup defaultValue={['two']}>
          <Toggle value="one">One</Toggle>
          <Toggle value="two">Two</Toggle>
        </ToggleGroup>
      ))

      const [button1, button2] = screen.getAllByRole('button')
      expect(button1?.getAttribute('aria-pressed')).toBe('false')
      expect(button2?.getAttribute('aria-pressed')).toBe('true')
      expect(button2?.hasAttribute('data-pressed')).toBe(true)

      fireEvent.click(button1!)
      flush()
      expect(button1?.getAttribute('aria-pressed')).toBe('true')
      expect(button2?.getAttribute('aria-pressed')).toBe('false')

      fireEvent.click(button1!)
      flush()
      expect(button1?.getAttribute('aria-pressed')).toBe('false')
      expect(button2?.getAttribute('aria-pressed')).toBe('false')
    })

    it('handles Toggles without explicit value prop', () => {
      render(() => (
        <ToggleGroup>
          <Toggle>First</Toggle>
          <Toggle value="">Second</Toggle>
        </ToggleGroup>
      ))

      const [button1, button2] = screen.getAllByRole('button')
      fireEvent.click(button1!)
      flush()
      expect(button1?.getAttribute('aria-pressed')).toBe('true')
      expect(button2?.getAttribute('aria-pressed')).toBe('false')

      fireEvent.click(button2!)
      flush()
      expect(button1?.getAttribute('aria-pressed')).toBe('false')
      expect(button2?.getAttribute('aria-pressed')).toBe('true')
    })
  })

  describe('controlled', () => {
    it('reflects controlled value updates', () => {
      const [value, setValue] = createSignal<Array<string>>(['two'])

      render(() => (
        <ToggleGroup value={value()}>
          <Toggle value="one">One</Toggle>
          <Toggle value="two">Two</Toggle>
        </ToggleGroup>
      ))

      const [button1, button2] = screen.getAllByRole('button')
      expect(button1?.getAttribute('aria-pressed')).toBe('false')
      expect(button2?.getAttribute('aria-pressed')).toBe('true')

      setValue(['one'])
      flush()
      expect(button1?.getAttribute('aria-pressed')).toBe('true')
      expect(button1?.hasAttribute('data-pressed')).toBe(true)
      expect(button2?.getAttribute('aria-pressed')).toBe('false')
    })

    it('updates controlled value through onValueChange', () => {
      const [value, setValue] = createSignal<Array<string>>(['two'])

      render(() => (
        <ToggleGroup value={value()} onValueChange={(next) => setValue(next)}>
          <Toggle value="one">One</Toggle>
          <Toggle value="two">Two</Toggle>
        </ToggleGroup>
      ))

      const [button1, button2] = screen.getAllByRole('button')
      fireEvent.click(button1!)
      flush()
      expect(value()).toEqual(['one'])
      expect(button1?.getAttribute('aria-pressed')).toBe('true')
      expect(button2?.getAttribute('aria-pressed')).toBe('false')
    })
  })

  describe('prop: disabled', () => {
    it('disables the whole group and prevents changes', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <ToggleGroup disabled onValueChange={onValueChange}>
          <Toggle value="one">One</Toggle>
          <Toggle value="two">Two</Toggle>
        </ToggleGroup>
      ))

      const group = screen.getByRole('group')
      const [button1, button2] = screen.getAllByRole('button')

      expect(group.hasAttribute(ToggleGroupDataAttributes.disabled)).toBe(true)
      expect(button1?.hasAttribute('disabled')).toBe(true)
      expect(button2?.hasAttribute('disabled')).toBe(true)

      fireEvent.click(button1!)
      flush()
      expect(onValueChange).not.toHaveBeenCalled()
      expect(button1?.getAttribute('aria-pressed')).toBe('false')
    })

    it('can disable individual items', () => {
      render(() => (
        <ToggleGroup>
          <Toggle value="one">One</Toggle>
          <Toggle value="two" disabled>
            Two
          </Toggle>
        </ToggleGroup>
      ))

      const [button1, button2] = screen.getAllByRole('button')
      expect(button1?.hasAttribute('disabled')).toBe(false)
      expect(button1?.hasAttribute('data-disabled')).toBe(false)
      expect(button2?.hasAttribute('disabled')).toBe(true)
      expect(button2?.hasAttribute('data-disabled')).toBe(true)
    })
  })

  describe('prop: orientation', () => {
    it('sets data-orientation="vertical" when orientation is vertical', () => {
      render(() => (
        <ToggleGroup orientation="vertical">
          <Toggle value="one">One</Toggle>
          <Toggle value="two">Two</Toggle>
        </ToggleGroup>
      ))

      expect(screen.getByRole('group').getAttribute(ToggleGroupDataAttributes.orientation)).toBe(
        'vertical',
      )
    })

    it('does not render aria-orientation on role="group"', () => {
      render(() => (
        <ToggleGroup orientation="horizontal">
          <Toggle value="one">One</Toggle>
          <Toggle value="two">Two</Toggle>
        </ToggleGroup>
      ))

      expect(screen.getByRole('group').hasAttribute('aria-orientation')).toBe(false)
    })
  })

  describe('prop: multiple', () => {
    it('sets data-multiple only when true', () => {
      const [multiple, setMultiple] = createSignal(false)

      render(() => (
        <ToggleGroup multiple={multiple()}>
          <Toggle value="one">One</Toggle>
        </ToggleGroup>
      ))

      const group = screen.getByRole('group')
      expect(group.hasAttribute(ToggleGroupDataAttributes.multiple)).toBe(false)

      setMultiple(true)
      flush()
      expect(group.hasAttribute(ToggleGroupDataAttributes.multiple)).toBe(true)

      setMultiple(false)
      flush()
      expect(group.hasAttribute(ToggleGroupDataAttributes.multiple)).toBe(false)
    })

    it('allows multiple items to be pressed when true', () => {
      render(() => (
        <ToggleGroup multiple defaultValue={['one']}>
          <Toggle value="one">One</Toggle>
          <Toggle value="two">Two</Toggle>
        </ToggleGroup>
      ))

      const [button1, button2] = screen.getAllByRole('button')
      expect(button1?.getAttribute('aria-pressed')).toBe('true')
      expect(button2?.getAttribute('aria-pressed')).toBe('false')

      fireEvent.click(button2!)
      flush()
      expect(button1?.getAttribute('aria-pressed')).toBe('true')
      expect(button2?.getAttribute('aria-pressed')).toBe('true')
    })

    it('allows only one item to be pressed when false', () => {
      render(() => (
        <ToggleGroup defaultValue={['one']}>
          <Toggle value="one">One</Toggle>
          <Toggle value="two">Two</Toggle>
        </ToggleGroup>
      ))

      const [button1, button2] = screen.getAllByRole('button')
      fireEvent.click(button2!)
      flush()
      expect(button1?.getAttribute('aria-pressed')).toBe('false')
      expect(button2?.getAttribute('aria-pressed')).toBe('true')
    })

    it('supports multiple selection when Toggles omit explicit value', () => {
      render(() => (
        <ToggleGroup multiple>
          <Toggle value="">First</Toggle>
          <Toggle>Second</Toggle>
        </ToggleGroup>
      ))

      const [button1, button2] = screen.getAllByRole('button')
      fireEvent.click(button1!)
      fireEvent.click(button2!)
      flush()
      expect(button1?.getAttribute('aria-pressed')).toBe('true')
      expect(button2?.getAttribute('aria-pressed')).toBe('true')

      fireEvent.click(button1!)
      flush()
      expect(button1?.getAttribute('aria-pressed')).toBe('false')
      expect(button2?.getAttribute('aria-pressed')).toBe('true')
    })

    it('preserves selection across reactive multiple transitions standalone and inside Toolbar.Group', () => {
      const [multiple, setMultiple] = createSignal(false)

      render(() => (
        <Toolbar.Root>
          <Toolbar.Group>
            <ToggleGroup data-testid="toggle-group" defaultValue={['one']} multiple={multiple()}>
              <Toggle value="one">One</Toggle>
              <Toggle value="two">Two</Toggle>
            </ToggleGroup>
          </Toolbar.Group>
        </Toolbar.Root>
      ))

      const group = screen.getByTestId('toggle-group')
      const [button1, button2] = screen.getAllByRole('button')

      expect(group.hasAttribute(ToggleGroupDataAttributes.multiple)).toBe(false)
      expect(button1?.getAttribute('aria-pressed')).toBe('true')

      setMultiple(true)
      flush()
      expect(group.hasAttribute(ToggleGroupDataAttributes.multiple)).toBe(true)

      fireEvent.click(button2!)
      flush()
      expect(button1?.getAttribute('aria-pressed')).toBe('true')
      expect(button2?.getAttribute('aria-pressed')).toBe('true')

      setMultiple(false)
      flush()
      fireEvent.click(button1!)
      flush()
      expect(button1?.getAttribute('aria-pressed')).toBe('false')
    })
  })

  describe('prop: onValueChange', () => {
    it('fires with next group value when items are clicked', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>()

      render(() => (
        <ToggleGroup onValueChange={onValueChange}>
          <Toggle value="one">One</Toggle>
          <Toggle value="two">Two</Toggle>
        </ToggleGroup>
      ))

      const [button1, button2] = screen.getAllByRole('button')
      fireEvent.click(button1!)
      flush()
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0]?.[0]).toEqual(['one'])

      fireEvent.click(button2!)
      flush()
      expect(onValueChange).toHaveBeenCalledTimes(2)
      expect(onValueChange.mock.calls[1]?.[0]).toEqual(['two'])
    })

    it('does not change value when eventDetails.cancel() is called', () => {
      const onValueChange = vi.fn<(...args: Array<any>) => any>(
        (_next: Array<string>, details: ToggleGroup.ChangeEventDetails) => {
          details.cancel()
        },
      )

      render(() => (
        <ToggleGroup onValueChange={onValueChange}>
          <Toggle value="one">One</Toggle>
          <Toggle value="two">Two</Toggle>
        </ToggleGroup>
      ))

      const [button1] = screen.getAllByRole('button')
      fireEvent.click(button1!)
      flush()

      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0]?.[0]).toEqual(['one'])
      expect(onValueChange.mock.calls[0]?.[1]).toMatchObject({
        reason: REASONS.none,
        isCanceled: true,
      })
      expect(button1?.getAttribute('aria-pressed')).toBe('false')
    })
  })

  describe('keyboard roving focus', () => {
    it('moves focus with horizontal LTR arrow keys, Home/End, and loops by default', () => {
      render(() => (
        <ToggleGroup>
          <Toggle value="one">One</Toggle>
          <Toggle value="two" disabled>
            Two
          </Toggle>
          <Toggle value="three">Three</Toggle>
          <Toggle value="four">Four</Toggle>
        </ToggleGroup>
      ))

      const [button1, , button3, button4] = screen.getAllByRole('button')
      expect(button1?.getAttribute('tabindex')).toBe('0')
      expect(button3?.getAttribute('tabindex')).toBe('-1')
      expect(button4?.getAttribute('tabindex')).toBe('-1')

      button1!.focus()
      fireEvent.keyDown(button1!, { key: 'ArrowRight' })
      expect(document.activeElement).toBe(button3)
      expect(button3?.getAttribute('tabindex')).toBe('0')
      expect(button1?.getAttribute('tabindex')).toBe('-1')

      fireEvent.keyDown(button3!, { key: 'ArrowDown' })
      expect(document.activeElement).toBe(button3)

      fireEvent.keyDown(button3!, { key: 'End' })
      expect(document.activeElement).toBe(button4)

      fireEvent.keyDown(button4!, { key: 'ArrowRight' })
      expect(document.activeElement).toBe(button1)

      fireEvent.keyDown(button1!, { key: 'ArrowLeft' })
      expect(document.activeElement).toBe(button4)

      fireEvent.keyDown(button4!, { key: 'Home' })
      expect(document.activeElement).toBe(button1)
    })

    it('mirrors horizontal arrow keys in RTL via DirectionProvider', () => {
      render(() => (
        <DirectionProvider direction="rtl">
          <ToggleGroup>
            <Toggle value="one">One</Toggle>
            <Toggle value="two">Two</Toggle>
            <Toggle value="three">Three</Toggle>
          </ToggleGroup>
        </DirectionProvider>
      ))

      const [button1, button2, button3] = screen.getAllByRole('button')
      button1!.focus()

      fireEvent.keyDown(button1!, { key: 'ArrowLeft' })
      expect(document.activeElement).toBe(button2)

      fireEvent.keyDown(button2!, { key: 'ArrowRight' })
      expect(document.activeElement).toBe(button1)

      fireEvent.keyDown(button1!, { key: 'ArrowRight' })
      expect(document.activeElement).toBe(button3)
    })

    it('respects orientation="vertical" and loopFocus={false}', () => {
      render(() => (
        <ToggleGroup orientation="vertical" loopFocus={false}>
          <Toggle value="one">One</Toggle>
          <Toggle value="two">Two</Toggle>
        </ToggleGroup>
      ))

      const group = screen.getByRole('group')
      const [button1, button2] = screen.getAllByRole('button')
      expect(group.getAttribute(ToggleGroupDataAttributes.orientation)).toBe('vertical')

      button1!.focus()
      fireEvent.keyDown(button1!, { key: 'ArrowRight' })
      expect(document.activeElement).toBe(button1)

      fireEvent.keyDown(button1!, { key: 'ArrowUp' })
      expect(document.activeElement).toBe(button1)

      fireEvent.keyDown(button1!, { key: 'ArrowDown' })
      expect(document.activeElement).toBe(button2)

      fireEvent.keyDown(button2!, { key: 'ArrowDown' })
      expect(document.activeElement).toBe(button2)
    })

    it('ignores horizontal arrow keys in vertical RTL orientation', () => {
      render(() => (
        <DirectionProvider direction="rtl">
          <ToggleGroup orientation="vertical">
            <Toggle value="one">One</Toggle>
            <Toggle value="two">Two</Toggle>
          </ToggleGroup>
        </DirectionProvider>
      ))

      const [button1, button2] = screen.getAllByRole('button')
      button1!.focus()

      fireEvent.keyDown(button1!, { key: 'ArrowLeft' })
      expect(document.activeElement).toBe(button1)

      fireEvent.keyDown(button1!, { key: 'ArrowDown' })
      expect(document.activeElement).toBe(button2)

      fireEvent.keyDown(button2!, { key: 'ArrowUp' })
      expect(document.activeElement).toBe(button1)
    })
  })

  describe('prop: render, class, style', () => {
    it('passes reactive state to functional class, style, and render', () => {
      const [multiple, setMultiple] = createSignal(false)

      render(() => (
        <ToggleGroup
          multiple={multiple()}
          orientation="vertical"
          class={(state) => ['tg', { 'is-multi': state.multiple }]}
          style={(state) => ({ gap: state.multiple ? '8px' : '4px' })}
          render={(props, state) => (
            <section
              {...props}
              data-state-multi={String(state.multiple)}
              data-state-orient={state.orientation}
            />
          )}
        >
          <Toggle value="one">One</Toggle>
        </ToggleGroup>
      ))

      const group = screen.getByRole('group')
      expect(group.tagName).toBe('SECTION')
      expect(group.classList.contains('tg')).toBe(true)
      expect(group.classList.contains('is-multi')).toBe(false)
      expect(group.style.gap).toBe('4px')
      expect(group.getAttribute('data-state-multi')).toBe('false')
      expect(group.getAttribute('data-state-orient')).toBe('vertical')

      setMultiple(true)
      flush()
      expect(group.classList.contains('is-multi')).toBe(true)
      expect(group.style.gap).toBe('8px')
      expect(group.getAttribute('data-state-multi')).toBe('true')
    })
  })

  it('F03: regular buttons inside ToggleGroup do not join roving focus', () => {
    render(() => (
      <ToggleGroup>
        <Toggle value="a" data-testid="toggle-a">
          A
        </Toggle>
        <button type="button" data-testid="plain-btn">
          Plain Action
        </button>
        <Toggle value="b" data-testid="toggle-b">
          B
        </Toggle>
      </ToggleGroup>
    ))
    flush()

    const toggleA = screen.getByTestId('toggle-a')
    const plainBtn = screen.getByTestId('plain-btn')
    const toggleB = screen.getByTestId('toggle-b')

    expect(toggleA.getAttribute('tabindex')).toBe('0')
    expect(toggleB.getAttribute('tabindex')).toBe('-1')
    // Plain button is untouched by ToggleGroup roving tabindex
    expect(plainBtn.hasAttribute('tabindex')).toBe(false)

    // ArrowRight moves directly from Toggle A to Toggle B, skipping Plain Action
    toggleA.focus()
    fireEvent.keyDown(toggleA, { key: 'ArrowRight' })
    flush()
    expect(document.activeElement).toBe(toggleB)
    expect(toggleB.getAttribute('tabindex')).toBe('0')
    expect(toggleA.getAttribute('tabindex')).toBe('-1')
    expect(plainBtn.hasAttribute('tabindex')).toBe(false)

    // Focusing Plain Action and pressing ArrowRight does not hijack focus into toggles
    plainBtn.focus()
    fireEvent.keyDown(plainBtn, { key: 'ArrowRight' })
    flush()
    expect(document.activeElement).toBe(plainBtn)
  })

  it('navigates by live DOM order after keyed reorder and skips aria-disabled toggles and plain buttons', () => {
    const [order, setOrder] = createSignal(['a', 'b', 'c'])

    render(() => (
      <ToggleGroup>
        <For each={order()}>
          {(id) => (
            <Toggle value={id} data-testid={`toggle-${id}`}>
              {id.toUpperCase()}
            </Toggle>
          )}
        </For>
        <Toggle value="ad" aria-disabled="true" data-testid="toggle-ad">
          AD
        </Toggle>
        <button type="button" data-testid="plain-btn">
          Plain
        </button>
      </ToggleGroup>
    ))
    flush()

    // Reorder A,B,C -> A,C,B while keeping keyed Toggle instances mounted
    setOrder(['a', 'c', 'b'])
    flush()

    const toggleA = screen.getByTestId('toggle-a')
    const toggleB = screen.getByTestId('toggle-b')
    const toggleC = screen.getByTestId('toggle-c')
    const toggleAd = screen.getByTestId('toggle-ad')
    const plainBtn = screen.getByTestId('plain-btn')

    expect(toggleAd.getAttribute('tabindex')).toBe('-1')
    expect(plainBtn.hasAttribute('tabindex')).toBe(false)

    toggleA.focus()
    fireEvent.keyDown(toggleA, { key: 'ArrowRight' })
    flush()
    expect(document.activeElement).toBe(toggleC)

    fireEvent.keyDown(toggleC, { key: 'ArrowRight' })
    flush()
    expect(document.activeElement).toBe(toggleB)

    // Loops back to A, skipping aria-disabled Toggle and plain <button>
    fireEvent.keyDown(toggleB, { key: 'ArrowRight' })
    flush()
    expect(document.activeElement).toBe(toggleA)
  })
})
