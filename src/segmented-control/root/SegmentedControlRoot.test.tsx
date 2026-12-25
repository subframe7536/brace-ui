import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { DirectionProvider } from '../../direction-provider'
import { Field } from '../../field'
import { Fieldset } from '../../fieldset'
import { Toolbar } from '../../toolbar'
import { SegmentedControl } from '../index'

import type { SegmentedControlRootActions } from './SegmentedControlRoot'

describe('SegmentedControl.Root', () => {
  it('renders a radiogroup with default horizontal orientation and uncontrolled defaultValue', () => {
    render(() => (
      <SegmentedControl.Root aria-label="View" defaultValue="list">
        <SegmentedControl.Indicator />
        <SegmentedControl.Item value="list">List</SegmentedControl.Item>
        <SegmentedControl.Item value="grid">Grid</SegmentedControl.Item>
        <SegmentedControl.Item value="board">Board</SegmentedControl.Item>
      </SegmentedControl.Root>
    ))

    const group = screen.getByRole('radiogroup', { name: 'View' })
    expect(group.getAttribute('aria-orientation')).toBe('horizontal')
    expect(group.getAttribute('data-orientation')).toBe('horizontal')

    const list = screen.getByRole('radio', { name: 'List' })
    const grid = screen.getByRole('radio', { name: 'Grid' })
    expect(list.getAttribute('aria-checked')).toBe('true')
    expect(list.hasAttribute('data-checked')).toBe(true)
    expect(list.hasAttribute('data-unchecked')).toBe(false)
    expect(grid.getAttribute('aria-checked')).toBe('false')
    expect(grid.hasAttribute('data-unchecked')).toBe(true)
    expect(grid.hasAttribute('data-checked')).toBe(false)
  })

  it('starts unchecked when no value or defaultValue is passed and puts Tab stop on first enabled item', () => {
    render(() => (
      <SegmentedControl.Root aria-label="View">
        <SegmentedControl.Item value="list" disabled>
          List
        </SegmentedControl.Item>
        <SegmentedControl.Item value="grid">Grid</SegmentedControl.Item>
        <SegmentedControl.Item value="board">Board</SegmentedControl.Item>
      </SegmentedControl.Root>
    ))

    const list = screen.getByRole('radio', { name: 'List' })
    const grid = screen.getByRole('radio', { name: 'Grid' })
    const board = screen.getByRole('radio', { name: 'Board' })

    expect(list.getAttribute('aria-checked')).toBe('false')
    expect(grid.getAttribute('aria-checked')).toBe('false')
    expect(grid.getAttribute('tabindex')).toBe('0')
    expect(board.getAttribute('tabindex')).toBe('-1')
  })

  it('switches value on click and reports item-press reason', () => {
    const onValueChange = vi.fn<NonNullable<SegmentedControl.Root.Props['onValueChange']>>()
    render(() => (
      <SegmentedControl.Root aria-label="View" defaultValue="list" onValueChange={onValueChange}>
        <SegmentedControl.Item value="list">List</SegmentedControl.Item>
        <SegmentedControl.Item value="grid">Grid</SegmentedControl.Item>
      </SegmentedControl.Root>
    ))

    const grid = screen.getByRole('radio', { name: 'Grid' })
    fireEvent.click(grid)

    expect(grid.getAttribute('aria-checked')).toBe('true')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0]?.[0]).toBe('grid')
    expect(onValueChange.mock.calls[0]?.[1]?.reason).toBe('item-press')
  })

  it('supports controlled value and cancelable onValueChange', () => {
    const [value, setValue] = createSignal<string | null>('list')
    let shouldCancel = true

    render(() => (
      <SegmentedControl.Root
        aria-label="View"
        value={value()}
        onValueChange={(next, details) => {
          if (shouldCancel) {
            details.cancel()
            return
          }
          setValue(next)
        }}
      >
        <SegmentedControl.Item value="list">List</SegmentedControl.Item>
        <SegmentedControl.Item value="grid">Grid</SegmentedControl.Item>
      </SegmentedControl.Root>
    ))

    const list = screen.getByRole('radio', { name: 'List' })
    const grid = screen.getByRole('radio', { name: 'Grid' })

    fireEvent.click(grid)
    expect(list.getAttribute('aria-checked')).toBe('true')
    expect(grid.getAttribute('aria-checked')).toBe('false')

    shouldCancel = false
    fireEvent.click(grid)
    expect(grid.getAttribute('aria-checked')).toBe('true')
    expect(value()).toBe('grid')
  })

  it('moves and checks items with arrow keys, wraps by default, and respects loop={false}', () => {
    const onValueChange = vi.fn<NonNullable<SegmentedControl.Root.Props['onValueChange']>>()
    const { unmount } = render(() => (
      <SegmentedControl.Root aria-label="View" defaultValue="list" onValueChange={onValueChange}>
        <SegmentedControl.Item value="list">List</SegmentedControl.Item>
        <SegmentedControl.Item value="grid" disabled>
          Grid
        </SegmentedControl.Item>
        <SegmentedControl.Item value="board">Board</SegmentedControl.Item>
      </SegmentedControl.Root>
    ))

    const list = screen.getByRole('radio', { name: 'List' })
    const board = screen.getByRole('radio', { name: 'Board' })

    list.focus()
    fireEvent.keyDown(list, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(board)
    expect(board.getAttribute('aria-checked')).toBe('true')
    expect(onValueChange.mock.calls[0]?.[1]?.reason).toBe('list-navigation')

    fireEvent.keyDown(board, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(list)
    expect(list.getAttribute('aria-checked')).toBe('true')

    unmount()

    render(() => (
      <SegmentedControl.Root aria-label="No Loop" defaultValue="board" loop={false}>
        <SegmentedControl.Item value="list">List</SegmentedControl.Item>
        <SegmentedControl.Item value="board">Board</SegmentedControl.Item>
      </SegmentedControl.Root>
    ))

    const boardNoLoop = screen.getByRole('radio', { name: 'Board' })
    boardNoLoop.focus()
    fireEvent.keyDown(boardNoLoop, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(boardNoLoop)
    expect(boardNoLoop.getAttribute('aria-checked')).toBe('true')
  })

  it('moves to the first and last enabled item and checks them with Home and End', () => {
    const onValueChange = vi.fn<NonNullable<SegmentedControl.Root.Props['onValueChange']>>()
    render(() => (
      <SegmentedControl.Root aria-label="View" defaultValue="grid" onValueChange={onValueChange}>
        <SegmentedControl.Item value="first" disabled>
          First
        </SegmentedControl.Item>
        <SegmentedControl.Item value="list">List</SegmentedControl.Item>
        <SegmentedControl.Item value="grid">Grid</SegmentedControl.Item>
        <SegmentedControl.Item value="board">Board</SegmentedControl.Item>
        <SegmentedControl.Item value="last" disabled>
          Last
        </SegmentedControl.Item>
      </SegmentedControl.Root>
    ))

    const list = screen.getByRole('radio', { name: 'List' })
    const grid = screen.getByRole('radio', { name: 'Grid' })
    const board = screen.getByRole('radio', { name: 'Board' })

    grid.focus()
    expect(fireEvent.keyDown(grid, { key: 'End' })).toBe(false)
    expect(document.activeElement).toBe(board)
    expect(board.getAttribute('aria-checked')).toBe('true')
    expect(onValueChange.mock.calls[0]?.[1]?.reason).toBe('list-navigation')

    fireEvent.keyDown(board, { key: 'Home' })
    expect(document.activeElement).toBe(list)
    expect(list.getAttribute('aria-checked')).toBe('true')

    // Home/End do not wrap even with loop enabled, and modified keys are ignored.
    onValueChange.mockClear()
    expect(fireEvent.keyDown(list, { key: 'Home' })).toBe(true)
    expect(fireEvent.keyDown(list, { key: 'End', shiftKey: true })).toBe(true)
    expect(document.activeElement).toBe(list)
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('moves focus only with Home and End when readOnly', () => {
    const onValueChange = vi.fn<NonNullable<SegmentedControl.Root.Props['onValueChange']>>()
    render(() => (
      <SegmentedControl.Root
        aria-label="View"
        defaultValue="list"
        readOnly
        loop={false}
        onValueChange={onValueChange}
      >
        <SegmentedControl.Item value="list">List</SegmentedControl.Item>
        <SegmentedControl.Item value="grid">Grid</SegmentedControl.Item>
        <SegmentedControl.Item value="board">Board</SegmentedControl.Item>
      </SegmentedControl.Root>
    ))

    const list = screen.getByRole('radio', { name: 'List' })
    const board = screen.getByRole('radio', { name: 'Board' })

    list.focus()
    fireEvent.keyDown(list, { key: 'End' })
    expect(document.activeElement).toBe(board)
    expect(list.getAttribute('aria-checked')).toBe('true')
    expect(board.getAttribute('aria-checked')).toBe('false')

    fireEvent.keyDown(board, { key: 'Home' })
    expect(document.activeElement).toBe(list)
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('respects RTL direction for horizontal arrow keys', () => {
    render(() => (
      <DirectionProvider direction="rtl">
        <SegmentedControl.Root aria-label="View" defaultValue="list">
          <SegmentedControl.Item value="list">List</SegmentedControl.Item>
          <SegmentedControl.Item value="grid">Grid</SegmentedControl.Item>
        </SegmentedControl.Root>
      </DirectionProvider>
    ))

    const list = screen.getByRole('radio', { name: 'List' })
    const grid = screen.getByRole('radio', { name: 'Grid' })

    list.focus()
    fireEvent.keyDown(list, { key: 'ArrowLeft' })
    expect(document.activeElement).toBe(grid)
    expect(grid.getAttribute('aria-checked')).toBe('true')
  })

  it('keeps items focusable on readOnly and moves focus without changing value', () => {
    const onValueChange = vi.fn<NonNullable<SegmentedControl.Root.Props['onValueChange']>>()
    render(() => (
      <SegmentedControl.Root
        aria-label="View"
        defaultValue="list"
        readOnly
        onValueChange={onValueChange}
      >
        <SegmentedControl.Item value="list">List</SegmentedControl.Item>
        <SegmentedControl.Item value="grid">Grid</SegmentedControl.Item>
      </SegmentedControl.Root>
    ))

    const group = screen.getByRole('radiogroup', { name: 'View' })
    expect(group.getAttribute('aria-readonly')).toBe('true')
    expect(group.hasAttribute('data-readonly')).toBe(true)

    const list = screen.getByRole('radio', { name: 'List' })
    const grid = screen.getByRole('radio', { name: 'Grid' })

    fireEvent.click(grid)
    expect(list.getAttribute('aria-checked')).toBe('true')
    expect(onValueChange).not.toHaveBeenCalled()

    list.focus()
    fireEvent.keyDown(list, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(grid)
    expect(list.getAttribute('aria-checked')).toBe('true')
    expect(grid.getAttribute('aria-checked')).toBe('false')
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('blocks interaction and form submission when disabled', () => {
    const onValueChange = vi.fn<NonNullable<SegmentedControl.Root.Props['onValueChange']>>()
    render(() => (
      <form>
        <SegmentedControl.Root
          aria-label="Theme"
          name="theme"
          defaultValue="light"
          disabled
          onValueChange={onValueChange}
        >
          <SegmentedControl.Item value="light">Light</SegmentedControl.Item>
          <SegmentedControl.Item value="dark">Dark</SegmentedControl.Item>
        </SegmentedControl.Root>
      </form>
    ))

    const group = screen.getByRole('radiogroup', { name: 'Theme' })
    expect(group.getAttribute('aria-disabled')).toBe('true')
    expect(group.hasAttribute('data-disabled')).toBe(true)

    const dark = screen.getByRole('radio', { name: 'Dark' })
    fireEvent.click(dark)
    expect(onValueChange).not.toHaveBeenCalled()

    const formEl = group.closest('form')!
    const data = new FormData(formEl)
    expect(data.get('theme')).toBeNull()
  })

  it('integrates with native form submission and reset', () => {
    const onValueChange = vi.fn<NonNullable<SegmentedControl.Root.Props['onValueChange']>>()
    render(() => (
      <form>
        <SegmentedControl.Root
          aria-label="Theme"
          name="theme"
          defaultValue="light"
          required
          onValueChange={onValueChange}
        >
          <SegmentedControl.Item value="light">Light</SegmentedControl.Item>
          <SegmentedControl.Item value="dark">Dark</SegmentedControl.Item>
        </SegmentedControl.Root>
      </form>
    ))

    const group = screen.getByRole('radiogroup', { name: 'Theme' })
    expect(group.getAttribute('aria-required')).toBe('true')
    expect(group.hasAttribute('data-required')).toBe(true)

    const dark = screen.getByRole('radio', { name: 'Dark' })
    fireEvent.click(dark)

    const formEl = group.closest('form')!
    expect(new FormData(formEl).get('theme')).toBe('dark')

    fireEvent.reset(formEl)
    expect(screen.getByRole('radio', { name: 'Light' }).getAttribute('aria-checked')).toBe('true')
    expect(onValueChange).toHaveBeenLastCalledWith(
      'light',
      expect.objectContaining({ reason: 'reset' }),
    )
  })

  it('integrates with Field and Fieldset', () => {
    render(() => (
      <Fieldset.Root disabled>
        <Fieldset.Legend>Preferences</Fieldset.Legend>
        <Field.Root name="density">
          <Field.Label>Density</Field.Label>
          <SegmentedControl.Root defaultValue="comfortable">
            <SegmentedControl.Item value="comfortable">Comfortable</SegmentedControl.Item>
            <SegmentedControl.Item value="compact">Compact</SegmentedControl.Item>
          </SegmentedControl.Root>
        </Field.Root>
      </Fieldset.Root>
    ))

    const group = screen.getByRole('radiogroup')
    expect(group.hasAttribute('data-disabled')).toBe(true)
    expect(group.getAttribute('aria-labelledby')).toBeTruthy()
  })

  it('exposes imperative actions via actionsRef', () => {
    let actions: SegmentedControlRootActions<'day' | 'week' | 'month'> | undefined
    const onValueChange =
      vi.fn<NonNullable<SegmentedControl.Root.Props<'day' | 'week' | 'month'>['onValueChange']>>()

    render(() => (
      <SegmentedControl.Root<'day' | 'week' | 'month'>
        aria-label="Range"
        defaultValue="day"
        onValueChange={onValueChange}
        actionsRef={(api) => {
          actions = api
        }}
      >
        <SegmentedControl.Item value="day">Day</SegmentedControl.Item>
        <SegmentedControl.Item value="week">Week</SegmentedControl.Item>
        <SegmentedControl.Item value="month">Month</SegmentedControl.Item>
      </SegmentedControl.Root>
    ))

    expect(actions?.getValue()).toBe('day')
    expect(actions?.setValue('month')).toBe(true)
    flush()
    expect(actions?.getValue()).toBe('month')
    expect(onValueChange).toHaveBeenCalledWith(
      'month',
      expect.objectContaining({ reason: 'imperative-action' }),
    )

    actions?.focus()
    expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'Month' }))
  })

  it('joins Toolbar roving focus without auto-checking on arrow keys and checks on Enter', () => {
    render(() => (
      <Toolbar.Root>
        <Toolbar.Button>Bold</Toolbar.Button>
        <SegmentedControl.Root aria-label="Align" defaultValue="left">
          <SegmentedControl.Item value="left">Left</SegmentedControl.Item>
          <SegmentedControl.Item value="center">Center</SegmentedControl.Item>
        </SegmentedControl.Root>
      </Toolbar.Root>
    ))

    const bold = screen.getByRole('button', { name: 'Bold' })
    const left = screen.getByRole('radio', { name: 'Left' })
    const center = screen.getByRole('radio', { name: 'Center' })

    bold.focus()
    fireEvent.keyDown(bold, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(left)

    fireEvent.keyDown(left, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(center)
    expect(left.getAttribute('aria-checked')).toBe('true')
    expect(center.getAttribute('aria-checked')).toBe('false')

    fireEvent.keyDown(center, { key: 'Home' })
    expect(left.getAttribute('aria-checked')).toBe('true')
    expect(center.getAttribute('aria-checked')).toBe('false')

    fireEvent.keyDown(center, { key: 'Enter' })
    expect(center.getAttribute('aria-checked')).toBe('true')
  })

  it('supports function class, style, ref composition, and function render prop', () => {
    let rootRef: HTMLDivElement | undefined
    render(() => (
      <SegmentedControl.Root
        aria-label="View"
        defaultValue="list"
        orientation="vertical"
        ref={(el) => {
          rootRef = el
        }}
        class={(state) => `seg-${state.orientation}-${state.value}`}
        style={(state) => ({ 'min-width': state.orientation === 'vertical' ? '120px' : '200px' })}
        render={(props, state) => <section {...props} data-custom={state.value ?? 'none'} />}
      >
        <SegmentedControl.Item value="list">List</SegmentedControl.Item>
      </SegmentedControl.Root>
    ))

    const group = screen.getByRole('radiogroup', { name: 'View' })
    expect(group.tagName).toBe('SECTION')
    expect(group.className).toContain('seg-vertical-list')
    expect(group.style.minWidth).toBe('120px')
    expect(group.getAttribute('data-custom')).toBe('list')
    expect(rootRef).toBe(group)
  })

  it('keeps hidden radio checked synced with aria-checked on direct native click', () => {
    const { container } = render(() => (
      <SegmentedControl.Root defaultValue="a" aria-label="Mode">
        <SegmentedControl.Item value="a">A</SegmentedControl.Item>
        <SegmentedControl.Item value="b">B</SegmentedControl.Item>
      </SegmentedControl.Root>
    ))
    flush()

    const radioB = screen.getByRole('radio', { name: 'B' })
    const hiddenB = container.querySelector<HTMLInputElement>('input[type="radio"][value="b"]')!
    expect(radioB.getAttribute('aria-checked')).toBe('false')
    expect(hiddenB.checked).toBe(false)

    fireEvent.click(hiddenB)
    flush()

    expect(radioB.getAttribute('aria-checked')).toBe('false')
    expect(hiddenB.checked).toBe(false)
  })
})
