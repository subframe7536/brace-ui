import { fireEvent, render, screen } from '@solidjs/testing-library'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { Listbox } from '../index'

describe('macOS listbox shortcuts', () => {
  beforeEach(() => {
    vi.spyOn(navigator, 'platform', 'get').mockReturnValue('MacIntel')
  })
  afterEach(() => {
    vi.restoreAllMocks()
  })
  function setup(multiple: boolean | 'opt-in' = true, disabled = false) {
    const change = vi.fn<(value: unknown) => void>()
    render(() => (
      <Listbox.Root
        multiple={multiple}
        defaultValue={multiple ? ['a'] : 'a'}
        onValueChange={change}
      >
        <Listbox.List>
          <Listbox.Item value="a">Apple</Listbox.Item>
          <Listbox.Item value="b" disabled={disabled}>
            Berry
          </Listbox.Item>
          <Listbox.Item value="c">Cherry</Listbox.Item>
        </Listbox.List>
      </Listbox.Root>
    ))
    const [a, b, c] = screen.getAllByRole('option') as [HTMLElement, HTMLElement, HTMLElement]
    return { a, b, c, change }
  }
  const optionSpace = { key: '\u00A0', code: 'Space', altKey: true }
  it('toggles with the physical Space key when Option produces a nonbreaking space', () => {
    const { b, change } = setup()
    b.focus()
    fireEvent.keyDown(b, optionSpace)
    expect(change.mock.calls[0]?.[0]).toEqual(['a', 'b'])
  })
  it('leaves Option+Space alone in single mode', () => {
    const { b, change } = setup(false)
    b.focus()
    fireEvent.keyDown(b, optionSpace)
    expect(change).not.toHaveBeenCalled()
  })
  it('does not toggle on repeated keydown', () => {
    const { b, change } = setup()
    b.focus()
    fireEvent.keyDown(b, optionSpace)
    fireEvent.keyDown(b, { ...optionSpace, repeat: true })
    fireEvent.keyUp(b, optionSpace)
    expect(change).toHaveBeenCalledTimes(1)
  })
  it('ignores Option+Space on disabled options without moving the range anchor', () => {
    const { a, b, c, change } = setup(true, true)
    fireEvent.click(a)
    b.focus()
    fireEvent.keyDown(b, optionSpace)
    fireEvent.click(c, { shiftKey: true })
    expect(change.mock.calls.at(-1)?.[0]).toEqual(['a', 'c'])
  })
  it('moves focus with Option+Down before toggling in opt-in mode', () => {
    const { a, b, change } = setup('opt-in')
    a.focus()
    fireEvent.keyDown(a, { key: 'ArrowDown', altKey: true })
    expect(document.activeElement).toBe(b)
    expect(change).not.toHaveBeenCalled()
    fireEvent.keyDown(b, optionSpace)
    expect(change.mock.calls[0]?.[0]).toEqual(['a', 'b'])
  })
  it('leaves Cmd+Down to the platform', () => {
    const { a } = setup('opt-in')
    a.focus()
    fireEvent.keyDown(a, { key: 'ArrowDown', metaKey: true })
    expect(document.activeElement).toBe(a)
  })
  it('ends typeahead when Option+Space toggles the match', () => {
    const { a, b, change } = setup()
    a.focus()
    fireEvent.keyDown(a, { key: 'b' })
    expect(document.activeElement).toBe(b)
    fireEvent.keyDown(b, optionSpace)
    fireEvent.keyUp(b, optionSpace)
    fireEvent.keyDown(b, { key: ' ', code: 'Space' })
    fireEvent.keyUp(b, { key: ' ', code: 'Space' })
    expect(change.mock.calls.map(([v]) => v)).toEqual([['a', 'b'], ['a']])
  })
})
