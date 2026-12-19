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
