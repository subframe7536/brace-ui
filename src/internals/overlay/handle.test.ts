import { createRoot, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { OverlayHandle, useOverlayHandle } from './handle'
import type { OverlayHandleTriggerEntry } from './handle'

interface ExtendedTriggerEntry extends OverlayHandleTriggerEntry<string> {
  closeDelay: () => number
}

describe('OverlayHandle', () => {
  it('cleans up synchronously registered root if owner disposes before effects flush', () => {
    const handle = new OverlayHandle<{ open: () => boolean }, string>()
    const openByTrigger = vi.fn<(triggerId: string | null) => void>()

    const dispose = createRoot((d) => {
      useOverlayHandle(() => handle, {
        context: { open: () => false },
        openByTrigger,
        openWithPayload: vi.fn<(payload: string) => void>(),
        close: vi.fn<() => void>(),
      })
      // Synchronous registration makes imperative open work immediately
      handle.open('t1')
      return d
    })

    expect(openByTrigger).toHaveBeenCalledTimes(1)
    expect(openByTrigger).toHaveBeenCalledWith('t1')

    // Dispose immediately before effect flush; onCleanup must detach the root
    dispose()
    handle.open('t2')
    expect(openByTrigger).toHaveBeenCalledTimes(1)
    expect(handle.isOpen).toBe(false)
  })

  it('increments triggersVersion when triggers register and unregister', () => {
    const handle = new OverlayHandle<{ open: () => boolean }, string, ExtendedTriggerEntry>()
    expect(handle.triggersVersion()).toBe(0)

    const unregister = handle.registerTrigger({
      id: 'detached-1',
      element: () => undefined,
      payload: () => 'hello',
      closeDelay: () => 250,
    })
    flush()

    expect(handle.triggersVersion()).toBe(1)
    expect(handle.getTrigger('detached-1')?.closeDelay()).toBe(250)

    unregister()
    flush()
    expect(handle.triggersVersion()).toBe(2)
    expect(handle.getTrigger('detached-1')).toBeUndefined()
  })
})
