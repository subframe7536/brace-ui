import { expect, it, vi } from 'vitest'

import { ListFocus } from './listFocus'

it('uses the destination index during focus even if the item rendered at an old index', () => {
  const list = document.createElement('div')
  const item = document.createElement('button')
  list.append(item)
  document.body.append(list)
  const highlightItem = vi.fn<(index: number, event: Event | undefined) => void>()
  const focus = new ListFocus({
    getActiveIndex: () => 0,
    getItemFocused: () => false,
    getListElement: () => list,
    getDisabled: () => false,
    getElementAt: (index) => (index === 1 ? item : null),
    highlightItem,
    unhighlightItem: vi.fn<() => void>(),
    setActiveIndex: vi.fn<() => void>(),
    getTabStopIndex: () => 0,
    getValueAt: (i) => i,
    indexOfValue: Number,
  })
  const event = new KeyboardEvent('keydown', { key: 'ArrowDown' })
  let index: number | undefined
  item.addEventListener('focus', () => {
    index = focus.getFocusedIndex(0)
  })
  try {
    expect(focus.moveTo(1, event)).toBe(true)
    expect(highlightItem).toHaveBeenCalledWith(1, event)
    expect(index).toBe(1)
    expect(focus.getFocusedIndex(0)).toBe(0)
  } finally {
    list.remove()
  }
})
