import { describe, expect, it } from 'vitest'

import { createChangeEventDetails } from '../../internals/event-details'
import { REASONS } from '../../internals/reasons'

import { ListSelection } from './listSelection'
import type { ListSelectionController } from './listSelection'

function createController(options: {
  items: Array<string>
  disabled?: ReadonlySet<number>
  multiple: boolean | 'opt-in'
  initialSelected: Array<unknown>
}) {
  let selected = [...options.initialSelected]
  const controller: ListSelectionController = {
    getMultiple: () => options.multiple,
    getSelectedValues: () => selected,
    getCount: () => options.items.length,
    getValueAt: (index) => options.items[index],
    indexOfValue: (value) => options.items.indexOf(String(value)),
    isItemDisabled: (index) => options.disabled?.has(index) ?? false,
    getTabStopIndex: () => 0,
    commitSelection: (nextValue, reason) => {
      selected = nextValue
      return createChangeEventDetails(reason)
    },
  }
  return {
    controller,
    getSelected: () => selected,
  }
}

describe('listSelection', () => {
  it('preserves pre-selected disabled items when moveTo lands on a disabled item in multiple mode', () => {
    const multipleState = createController({
      items: ['a', 'b', 'c', 'd'],
      disabled: new Set([1]),
      multiple: true,
      initialSelected: ['b'],
    })
    new ListSelection(multipleState.controller).moveTo(1, new KeyboardEvent('keydown'))
    expect(multipleState.getSelected()).toEqual(['b'])

    const optInState = createController({
      items: ['a', 'b', 'c', 'd'],
      disabled: new Set([1]),
      multiple: 'opt-in',
      initialSelected: ['b'],
    })
    new ListSelection(optInState.controller).moveTo(1, new KeyboardEvent('keydown'))
    expect(optInState.getSelected()).toEqual(['b'])
  })

  it('clears selection to [null] when moveTo lands on a disabled item in single mode', () => {
    const singleState = createController({
      items: ['a', 'b', 'c', 'd'],
      disabled: new Set([1]),
      multiple: false,
      initialSelected: ['b'],
    })
    const details = new ListSelection(singleState.controller).moveTo(
      1,
      new KeyboardEvent('keydown'),
    )
    expect(details.reason).toBe(REASONS.listNavigation)
    expect(singleState.getSelected()).toEqual([null])
  })
})
