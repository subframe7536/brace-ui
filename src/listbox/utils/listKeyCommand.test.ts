import { describe, expect, it } from 'vitest'

import { isMacToggleKey, resolveListKeyCommand } from './listKeyCommand'
import type { ListKey, ListKeyContext } from './listKeyCommand'

function createKey(overrides: Partial<ListKey> & { key: string }): ListKey {
  return {
    shiftKey: false,
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    ...overrides,
  }
}

function createContext(overrides: Partial<ListKeyContext> = {}): ListKeyContext {
  return {
    orientation: 'vertical',
    rtl: false,
    currentIndex: 1,
    count: 4,
    multiple: false,
    activateOnFocus: false,
    mac: false,
    ...overrides,
  }
}

describe('listKeyCommand', () => {
  it('resolves vertical arrows, Home, and End', () => {
    expect(resolveListKeyCommand(createKey({ key: 'ArrowDown' }), createContext())).toEqual({
      type: 'move',
      index: 2,
      focusOnly: false,
    })
    expect(resolveListKeyCommand(createKey({ key: 'ArrowUp' }), createContext())).toEqual({
      type: 'move',
      index: 0,
      focusOnly: false,
    })
    expect(resolveListKeyCommand(createKey({ key: 'Home' }), createContext())).toEqual({
      type: 'move',
      index: 0,
      focusOnly: false,
    })
    expect(resolveListKeyCommand(createKey({ key: 'End' }), createContext())).toEqual({
      type: 'move',
      index: 3,
      focusOnly: false,
    })
    expect(
      resolveListKeyCommand(createKey({ key: 'ArrowUp' }), createContext({ currentIndex: 0 })),
    ).toEqual({ type: 'none' })
    expect(
      resolveListKeyCommand(createKey({ key: 'ArrowDown' }), createContext({ currentIndex: 3 })),
    ).toEqual({ type: 'none' })
  })

  it('resolves horizontal LTR and RTL arrows', () => {
    expect(
      resolveListKeyCommand(
        createKey({ key: 'ArrowRight' }),
        createContext({ orientation: 'horizontal', rtl: false }),
      ),
    ).toEqual({ type: 'move', index: 2, focusOnly: false })

    expect(
      resolveListKeyCommand(
        createKey({ key: 'ArrowLeft' }),
        createContext({ orientation: 'horizontal', rtl: true }),
      ),
    ).toEqual({ type: 'move', index: 2, focusOnly: false })

    expect(
      resolveListKeyCommand(
        createKey({ key: 'ArrowRight' }),
        createContext({ orientation: 'horizontal', rtl: true }),
      ),
    ).toEqual({ type: 'move', index: 0, focusOnly: false })
  })

  it('handles multiple selection shortcuts (Shift+Arrow, Ctrl+Shift+Home/End, Ctrl+A)', () => {
    expect(
      resolveListKeyCommand(
        createKey({ key: 'ArrowDown', shiftKey: true }),
        createContext({ multiple: true }),
      ),
    ).toEqual({ type: 'extend', index: 2 })

    expect(
      resolveListKeyCommand(
        createKey({ key: 'Home', ctrlKey: true, shiftKey: true }),
        createContext({ multiple: true, currentIndex: 2 }),
      ),
    ).toEqual({ type: 'selectRange', from: 0, to: 2, focusIndex: 0 })

    expect(
      resolveListKeyCommand(
        createKey({ key: 'End', ctrlKey: true, shiftKey: true }),
        createContext({ multiple: true, currentIndex: 1 }),
      ),
    ).toEqual({ type: 'selectRange', from: 1, to: 3, focusIndex: 3 })

    expect(
      resolveListKeyCommand(
        createKey({ key: 'a', ctrlKey: true }),
        createContext({ multiple: true }),
      ),
    ).toEqual({ type: 'selectAll' })

    // Non-Latin layout physical KeyA
    expect(
      resolveListKeyCommand(
        createKey({ key: 'ф', code: 'KeyA', ctrlKey: true }),
        createContext({ multiple: true }),
      ),
    ).toEqual({ type: 'selectAll' })
  })

  it('resolves focus-only movement with Ctrl+Arrow (non-mac) and Option+Arrow (mac)', () => {
    expect(
      resolveListKeyCommand(
        createKey({ key: 'ArrowDown', ctrlKey: true }),
        createContext({ multiple: 'opt-in', mac: false }),
      ),
    ).toEqual({ type: 'move', index: 2, focusOnly: true })

    expect(
      resolveListKeyCommand(
        createKey({ key: 'ArrowDown', altKey: true }),
        createContext({ multiple: 'opt-in', mac: true }),
      ),
    ).toEqual({ type: 'move', index: 2, focusOnly: true })

    expect(
      resolveListKeyCommand(
        createKey({ key: 'ArrowDown', ctrlKey: true }),
        createContext({ multiple: true, activateOnFocus: true, mac: false }),
      ),
    ).toEqual({ type: 'move', index: 2, focusOnly: true })
  })

  it('detects Option+Space on macOS for multiple selection', () => {
    expect(
      isMacToggleKey(createKey({ key: '\u00A0', code: 'Space', altKey: true }), {
        multiple: true,
        mac: true,
      }),
    ).toBe(true)
    expect(
      isMacToggleKey(createKey({ key: ' ', code: 'Space', altKey: true }), {
        multiple: false,
        mac: true,
      }),
    ).toBe(false)
    expect(
      isMacToggleKey(createKey({ key: ' ', code: 'Space', altKey: true }), {
        multiple: true,
        mac: false,
      }),
    ).toBe(false)
  })
})

describe('command boundaries and platform shortcuts', () => {
  function command(key: string, mods: Partial<ListKey> = {}, ctx: Partial<ListKeyContext> = {}) {
    return resolveListKeyCommand(
      createKey({ key, ...mods }),
      createContext({ multiple: true, ...ctx }),
    )
  }
  it('ignores navigation in an empty list', () => {
    expect(command('End', {}, { count: 0 })).toBeNull()
  })
  it('starts at zero when no tab stop has registered', () => {
    expect(command('ArrowDown', {}, { currentIndex: null })).toEqual({
      type: 'move',
      index: 1,
      focusOnly: false,
    })
  })
  it('owns Home at the first item', () => {
    expect(command('Home', {}, { currentIndex: 0 })).toEqual({ type: 'none' })
  })
  it('does not wrap Shift+Down at the end', () => {
    expect(command('ArrowDown', { shiftKey: true }, { currentIndex: 3 })).toEqual({ type: 'none' })
  })
  it('cannot extend without an anchor', () => {
    expect(command('ArrowUp', { shiftKey: true }, { currentIndex: null })).toEqual({ type: 'none' })
  })
  it('ignores perpendicular arrows with Shift', () => {
    expect(command('ArrowRight', { shiftKey: true })).toBeNull()
  })
  it('extends backward in horizontal RTL', () => {
    expect(
      command('ArrowRight', { shiftKey: true }, { rtl: true, orientation: 'horizontal' }),
    ).toEqual({ type: 'extend', index: 0 })
  })
  it('ignores Ctrl+Arrow in independent toggle mode', () => {
    expect(command('ArrowDown', { ctrlKey: true })).toBeNull()
  })
  it('reserves Ctrl+Arrow for macOS', () => {
    expect(command('ArrowDown', { ctrlKey: true }, { mac: true, multiple: 'opt-in' })).toBeNull()
  })
  it('does not combine Option and Cmd to move focus', () => {
    expect(
      command('ArrowUp', { altKey: true, metaKey: true }, { mac: true, activateOnFocus: true }),
    ).toBeNull()
  })
  it('selects to the start on Cmd+Shift+Home', () => {
    expect(command('Home', { metaKey: true, shiftKey: true })).toEqual({
      type: 'selectRange',
      from: 0,
      to: 1,
      focusIndex: 0,
    })
  })
  it('cannot select to the end without focus', () => {
    expect(command('End', { ctrlKey: true, shiftKey: true }, { currentIndex: null })).toEqual({
      type: 'none',
    })
  })
  it('recognizes uppercase A with Caps Lock', () => {
    expect(command('A', { ctrlKey: true })).toEqual({ type: 'selectAll' })
  })
  it('respects a remapped Latin key at KeyA', () => {
    expect(command('q', { code: 'KeyA', ctrlKey: true })).toBeNull()
  })
  it('leaves AltGr+A to the keyboard layout', () => {
    expect(command('a', { altKey: true, ctrlKey: true })).toBeNull()
  })
})
