import { createRoot, createSignal, flush } from 'solid-js'
import { describe, expect, it } from 'vitest'

import { createLogicalCollection } from './collection'
import type { LogicalCollection } from './collection'

interface DemoItem {
  id: string
  label: string
  disabled?: boolean
}

describe('createLogicalCollection', () => {
  it('separates logical items from mounted DOM registrations', () => {
    let dispose!: () => void
    let collection!: LogicalCollection<DemoItem>

    createRoot((d) => {
      dispose = d
      const itemsList: Array<DemoItem> = [
        { id: 'a', label: 'Apple' },
        { id: 'b', label: 'Banana', disabled: true },
        { id: 'c', label: 'Cherry' },
        { id: 'd', label: 'Date' },
        { id: 'e', label: 'Elderberry' },
      ]

      collection = createLogicalCollection({
        items: () => itemsList,
        isItemDisabled: (item) => Boolean(item.disabled),
      })
    })

    // Only index 2 is mounted in the DOM (simulating a virtualized window).
    const el = document.createElement('div')
    const unregister = collection.registerMounted(2, {
      id: 'opt-2',
      element: () => el,
    })
    flush()

    expect(collection.count()).toBe(5)
    expect(collection.getItemAt(2)?.id).toBe('c')
    expect(collection.getItemAt(99)).toBeUndefined()
    expect(collection.getMountedAt(2)?.id).toBe('opt-2')
    expect(collection.getMountedIdAt(2)).toBe('opt-2')
    expect(collection.getMountedElementAt(2)).toBe(el)
    expect(collection.getMountedIdAt(4)).toBeUndefined()

    // Logical navigation crosses unmounted items and skips logically disabled index 1.
    expect(collection.getFirstEnabledIndex()).toBe(0)
    expect(collection.getNextEnabledIndex(null, 'first')).toBe(0)
    expect(collection.getNextEnabledIndex(null, 'last')).toBe(4)
    expect(collection.getNextEnabledIndex(0, 'next')).toBe(2)
    expect(collection.getNextEnabledIndex(2, 'prev')).toBe(0)
    expect(collection.getNextEnabledIndex(4, 'next', { loop: false })).toBe(-1)
    expect(collection.getNextEnabledIndex(4, 'next', { loop: true })).toBe(0)
    expect(collection.getNextEnabledIndex(0, 'prev', { loop: true })).toBe(4)

    // Unregistering cleans up mounted registration and increments mountedVersion.
    const vBefore = collection.mountedVersion()
    unregister()
    flush()
    expect(collection.getMountedAt(2)).toBeUndefined()
    expect(collection.getMountedIdAt(2)).toBeUndefined()
    expect(collection.mountedVersion()).toBe(vBefore + 1)

    dispose()
  })

  it('honors mounted disabled accessor in addition to logical isItemDisabled', () => {
    let dispose!: () => void
    let collection!: LogicalCollection<string>
    let setMountedDisabled!: (v: boolean) => void

    createRoot((d) => {
      dispose = d
      const itemsList = ['One', 'Two', 'Three']
      const [mountedDisabled, setDisabled] = createSignal(true)
      setMountedDisabled = setDisabled

      collection = createLogicalCollection({
        items: () => itemsList,
      })

      collection.registerMounted(1, {
        id: 'opt-1',
        element: () => null,
        disabled: mountedDisabled,
      })
    })
    flush()

    expect(collection.getNextEnabledIndex(0, 'next')).toBe(2)

    setMountedDisabled(false)
    flush()
    expect(collection.getNextEnabledIndex(0, 'next')).toBe(1)

    collection.clearMounted()
    flush()
    expect(collection.getMountedAt(1)).toBeUndefined()

    dispose()
  })
})
