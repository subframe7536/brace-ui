import { fireEvent, render, screen } from '@solidjs/testing-library'
import { createRoot, createSignal, flush, Show } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'

import { Dialog } from '../../dialog'
import { Popover } from '../../popover'
import { PreviewCard } from '../../preview-card'
import { REASONS } from '../reasons'

import { createDetachedOverlayRoot } from './root-state'

function setupControlledRoot(options?: {
  initialOpen?: boolean
  onOpenChange?: (
    nextOpen: boolean,
    details: { cancel: () => void; preventUnmountOnClose: () => void; reason: string },
    setOpen: (v: boolean) => void,
  ) => void
  onOpenChangeComplete?: (open: boolean) => void
}) {
  const [open, setOpenSignal] = createSignal(options?.initialOpen ?? false)
  const onOpenWillCommit = vi.fn<(nextOpen: boolean, details: { reason: string }) => void>()
  const onOpenCommitted =
    vi.fn<(nextOpen: boolean, details: { reason: string }, wasOpen: boolean) => void>()
  const onOpenChangeComplete = vi.fn<(nextOpen: boolean) => void>(options?.onOpenChangeComplete)

  let actions: { close: () => void; unmount: () => void } | undefined
  let controller!: ReturnType<typeof createDetachedOverlayRoot>
  let dispose!: () => void

  createRoot((d) => {
    dispose = d
    controller = createDetachedOverlayRoot({
      open,
      defaultOpen: () => false,
      triggerId: () => undefined,
      defaultTriggerId: () => undefined,
      handle: () => undefined,
      actionsRef: () => (a) => {
        actions = a
      },
      onOpenChange: (nextOpen, details) => {
        options?.onOpenChange?.(
          nextOpen,
          details as unknown as {
            cancel: () => void
            preventUnmountOnClose: () => void
            reason: string
          },
          setOpenSignal,
        )
      },
      onOpenChangeComplete,
      onOpenWillCommit,
      onOpenCommitted,
    })
  })

  return {
    open,
    setOpenSignal,
    controller,
    onOpenWillCommit,
    onOpenCommitted,
    onOpenChangeComplete,
    getActions: () => actions,
    dispose,
  }
}

describe('createDetachedOverlayRoot controlled commit contract', () => {
  it('commits immediately with request reason when controlled owner accepts synchronously', () => {
    const ctx = setupControlledRoot({
      onOpenChange: (nextOpen, _details, setControlled) => setControlled(nextOpen),
    })

    ctx.controller.setOpen(true, ctx.controller.createEventDetails(REASONS.triggerHover))
    flush()

    expect(ctx.controller.open()).toBe(true)
    expect(ctx.controller.lastOpenChangeReason()).toBe(REASONS.triggerHover)
    expect(ctx.onOpenWillCommit).toHaveBeenCalledTimes(1)
    expect(ctx.onOpenCommitted).toHaveBeenCalledTimes(1)
    expect(ctx.onOpenCommitted).toHaveBeenCalledWith(
      true,
      expect.objectContaining({ reason: REASONS.triggerHover }),
      false,
    )
    ctx.dispose()
  })

  it('does not invoke onOpenWillCommit, clear unmountPrevented, or commit when controlled owner refuses', () => {
    const ctx = setupControlledRoot({
      initialOpen: true,
      onOpenChange: () => {
        // Refuse open/close requests.
      },
    })

    // First test refusal of a close request.
    ctx.controller.setOpen(false, ctx.controller.createEventDetails(REASONS.escapeKey))
    flush()

    expect(ctx.controller.open()).toBe(true)
    expect(ctx.controller.lastOpenChangeReason()).toBeUndefined()
    expect(ctx.onOpenWillCommit).not.toHaveBeenCalled()
    expect(ctx.onOpenCommitted).not.toHaveBeenCalled()
    ctx.dispose()
  })

  it('does not commit when onOpenChange calls details.cancel()', () => {
    const ctx = setupControlledRoot({
      onOpenChange: (nextOpen, details, setControlled) => {
        details.cancel()
        setControlled(nextOpen)
      },
    })

    ctx.controller.setOpen(true, ctx.controller.createEventDetails(REASONS.triggerHover))
    // Even if owner erroneously flipped open after cancel(), the canceled request itself
    // did not commit with triggerHover metadata.
    expect(ctx.controller.lastOpenChangeReason()).toBeUndefined()
    expect(ctx.onOpenCommitted).not.toHaveBeenCalledWith(
      true,
      expect.objectContaining({ reason: REASONS.triggerHover }),
      false,
    )
    ctx.dispose()
  })

  it('handles delayed async acceptance as an observed external transition without stale hover metadata', async () => {
    const ctx = setupControlledRoot({
      onOpenChange: (nextOpen, _details, setControlled) => {
        queueMicrotask(() => setControlled(nextOpen))
      },
    })

    ctx.controller.setOpen(true, ctx.controller.createEventDetails(REASONS.triggerHover))
    flush()

    // Synchronously: not committed yet.
    expect(ctx.controller.open()).toBe(false)
    expect(ctx.onOpenWillCommit).not.toHaveBeenCalled()
    expect(ctx.onOpenCommitted).not.toHaveBeenCalled()

    await Promise.resolve()
    flush()

    // Once open changes asynchronously, observed transition commits with REASONS.none (not stale hover).
    expect(ctx.controller.open()).toBe(true)
    expect(ctx.controller.lastOpenChangeReason()).toBeUndefined()
    expect(ctx.onOpenWillCommit).toHaveBeenCalledTimes(1)
    expect(ctx.onOpenCommitted).toHaveBeenCalledTimes(1)
    expect(ctx.onOpenCommitted).toHaveBeenCalledWith(
      true,
      expect.objectContaining({ reason: REASONS.none }),
      false,
    )
    ctx.dispose()
  })

  it('prevents a refused request from contaminating a subsequent competing accepted request', () => {
    let acceptNext = false
    const ctx = setupControlledRoot({
      onOpenChange: (nextOpen, _details, setControlled) => {
        if (acceptNext) {
          setControlled(nextOpen)
        }
      },
    })

    // Refused hover request.
    ctx.controller.setOpen(true, ctx.controller.createEventDetails(REASONS.triggerHover))
    flush()
    expect(ctx.onOpenCommitted).not.toHaveBeenCalled()

    // Competing press request is accepted.
    acceptNext = true
    ctx.controller.setOpen(true, ctx.controller.createEventDetails(REASONS.triggerPress))
    flush()

    expect(ctx.controller.open()).toBe(true)
    expect(ctx.controller.lastOpenChangeReason()).toBe(REASONS.triggerPress)
    expect(ctx.onOpenCommitted).toHaveBeenCalledTimes(1)
    expect(ctx.onOpenCommitted).toHaveBeenCalledWith(
      true,
      expect.objectContaining({ reason: REASONS.triggerPress }),
      false,
    )
    ctx.dispose()
  })

  it('reconciles externally driven controlled open changes cleanly', () => {
    const ctx = setupControlledRoot({ initialOpen: false })

    ctx.setOpenSignal(true)
    flush()

    expect(ctx.controller.open()).toBe(true)
    expect(ctx.controller.lastOpenChangeReason()).toBeUndefined()
    expect(ctx.onOpenWillCommit).toHaveBeenCalledTimes(1)
    expect(ctx.onOpenCommitted).toHaveBeenCalledWith(
      true,
      expect.objectContaining({ reason: REASONS.none }),
      false,
    )

    ctx.setOpenSignal(false)
    flush()

    expect(ctx.controller.open()).toBe(false)
    expect(ctx.onOpenCommitted).toHaveBeenCalledWith(
      false,
      expect.objectContaining({ reason: REASONS.none }),
      true,
    )
    ctx.dispose()
  })

  it('establishes unmountPrevented before synchronous transition completion on controlled close and emits completion once after actions.unmount()', () => {
    const ctx = setupControlledRoot({
      initialOpen: true,
      onOpenChange: (nextOpen, details, setControlled) => {
        if (!nextOpen) {
          details.preventUnmountOnClose()
        }
        setControlled(nextOpen)
      },
    })
    flush()
    ctx.onOpenChangeComplete.mockClear()

    // Synchronously accepted controlled close with preventUnmountOnClose() while Web Animations
    // is unavailable (happy-dom): must keep mounted=true and must not emit completion prematurely.
    ctx.controller.setOpen(false, ctx.controller.createEventDetails(REASONS.escapeKey))
    flush()

    expect(ctx.controller.open()).toBe(false)
    expect(ctx.controller.mounted()).toBe(true)
    expect(ctx.onOpenChangeComplete).not.toHaveBeenCalled()

    // Calling actions.unmount() unmounts and emits completion(false) exactly once.
    ctx.getActions()?.unmount()
    flush()

    expect(ctx.controller.mounted()).toBe(false)
    expect(ctx.onOpenChangeComplete).toHaveBeenCalledTimes(1)
    expect(ctx.onOpenChangeComplete).toHaveBeenCalledWith(false)
    ctx.dispose()
  })
})

describe('overlay children lifecycle (renderOverlayChildren)', () => {
  it('does not remount overlay subtree when a payload render function reads an unrelated signal during setup', () => {
    const [unrelated, setUnrelated] = createSignal(0)
    const [payloadVal, setPayloadVal] = createSignal('initial')
    const handle = Popover.createHandle<string>()
    let mountCount = 0

    function Probe(props: { label: string | undefined }) {
      mountCount += 1
      return <span data-testid="probe">{props.label}</span>
    }

    render(() => (
      <div>
        <Popover.Trigger handle={handle} id="t1" payload={payloadVal()}>
          Open
        </Popover.Trigger>
        <Popover.Root handle={handle}>
          {(ctx) => {
            // Read an unrelated signal synchronously during render function setup.
            const initialUnrelated = unrelated()
            return (
              <Popover.Portal>
                <Popover.Positioner>
                  <Popover.Popup data-initial={String(initialUnrelated)}>
                    <Probe label={ctx.payload} />
                  </Popover.Popup>
                </Popover.Positioner>
              </Popover.Portal>
            )
          }}
        </Popover.Root>
      </div>
    ))
    flush()

    fireEvent.click(screen.getByRole('button', { name: 'Open' }))
    flush()

    const initialProbe = screen.getByTestId('probe')
    expect(initialProbe.textContent).toBe('initial')
    expect(mountCount).toBe(1)

    // Updating the unrelated signal must NOT remount the overlay subtree.
    setUnrelated(1)
    flush()
    expect(mountCount).toBe(1)
    expect(screen.getByTestId('probe')).toBe(initialProbe)

    // Updating payload via reactive getter keeps DOM identity intact while updating content.
    setPayloadVal('updated')
    flush()
    expect(mountCount).toBe(1)
    expect(screen.getByTestId('probe')).toBe(initialProbe)
    expect(screen.getByTestId('probe').textContent).toBe('updated')
  })

  it('keeps destructured payload reactive in PreviewCard while ignoring unrelated setup signals', () => {
    const [unrelated, setUnrelated] = createSignal(0)
    const [label, setLabel] = createSignal('Alpha')
    const handle = PreviewCard.createHandle<string>()
    let setupRuns = 0

    render(() => (
      <div>
        <PreviewCard.Trigger handle={handle} id="t1" href="#" payload={label()}>
          Link
        </PreviewCard.Trigger>
        <PreviewCard.Root handle={handle}>
          {({ payload }) => {
            setupRuns += 1
            void unrelated()
            return (
              <PreviewCard.Portal>
                <PreviewCard.Positioner>
                  <PreviewCard.Popup data-testid="pc-popup">{payload}</PreviewCard.Popup>
                </PreviewCard.Positioner>
              </PreviewCard.Portal>
            )
          }}
        </PreviewCard.Root>
      </div>
    ))
    flush()

    handle.open('t1')
    flush()
    expect(screen.getByTestId('pc-popup').textContent).toBe('Alpha')
    const runsAfterOpen = setupRuns

    // Unrelated setup signal must not trigger re-invocation even when payload was destructured.
    setUnrelated(1)
    flush()
    expect(setupRuns).toBe(runsAfterOpen)

    // Updating destructured payload still propagates reactively.
    setLabel('Beta')
    flush()
    expect(screen.getByTestId('pc-popup').textContent).toBe('Beta')
  })

  it('preserves reactive conditional JSX children while keeping Dialog child setup stable', () => {
    const [showExtra, setShowExtra] = createSignal(false)
    const [setupSignal, setSetupSignal] = createSignal('a')
    let triggerMounts = 0

    function StableTrigger() {
      triggerMounts += 1
      return (
        <Dialog.Trigger data-testid="stable-trigger" data-sig={setupSignal()}>
          Open
        </Dialog.Trigger>
      )
    }

    render(() => (
      <Dialog.Root>
        <StableTrigger />
        <Show when={showExtra()}>
          <span data-testid="extra">Extra</span>
        </Show>
        <Dialog.Portal>
          <Dialog.Popup data-testid="dlg-popup">Body</Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ))
    flush()

    expect(triggerMounts).toBe(1)
    expect(screen.queryByTestId('extra')).toBeNull()

    setSetupSignal('b')
    flush()
    expect(triggerMounts).toBe(1)

    setShowExtra(true)
    flush()
    expect(screen.getByTestId('extra').textContent).toBe('Extra')
    expect(triggerMounts).toBe(1)
  })

  it('supports payload callbacks with default parameters (function.length === 0)', () => {
    const handle = Popover.createHandle<string>()
    render(() => (
      <div>
        <Popover.Trigger handle={handle} id="t1" payload="Custom">
          Open
        </Popover.Trigger>
        <Popover.Root handle={handle}>
          {({ payload = 'Fallback' } = { payload: undefined }) => (
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup data-testid="default-param-popup">{payload}</Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          )}
        </Popover.Root>
      </div>
    ))
    flush()

    fireEvent.click(screen.getByRole('button', { name: 'Open' }))
    flush()
    expect(screen.getByTestId('default-param-popup').textContent).toBe('Custom')
  })

  it('preserves Popup, Positioner identity, focus, and local state across trigger/payload switches when using reactive ctx.payload', () => {
    const handle = Popover.createHandle<string>()

    function LocalCounter(props: { label: string | undefined }) {
      const [count, setCount] = createSignal(0)
      return (
        <div>
          <span data-testid="payload-text">{props.label}</span>
          <button type="button" data-testid="inc-btn" onClick={() => setCount((c) => c + 1)}>
            Count: {count()}
          </button>
        </div>
      )
    }

    render(() => (
      <div>
        <Popover.Trigger handle={handle} id="t1" payload="First">
          Trigger 1
        </Popover.Trigger>
        <Popover.Trigger handle={handle} id="t2" payload="Second">
          Trigger 2
        </Popover.Trigger>
        <Popover.Root handle={handle}>
          {(ctx) => (
            <Popover.Portal>
              <Popover.Positioner data-testid="pos">
                <Popover.Popup data-testid="pop">
                  <LocalCounter label={ctx.payload} />
                </Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          )}
        </Popover.Root>
      </div>
    ))
    flush()

    handle.open('t1')
    flush()

    const initialPos = screen.getByTestId('pos')
    const initialPop = screen.getByTestId('pop')
    const incBtn = screen.getByTestId('inc-btn')
    incBtn.focus()
    fireEvent.click(incBtn)
    flush()

    expect(screen.getByTestId('payload-text').textContent).toBe('First')
    expect(incBtn.textContent).toBe('Count: 1')
    expect(document.activeElement).toBe(incBtn)

    // Switch to trigger 2 with a different payload while open
    handle.open('t2')
    flush()

    expect(screen.getByTestId('payload-text').textContent).toBe('Second')
    expect(screen.getByTestId('pos')).toBe(initialPos)
    expect(screen.getByTestId('pop')).toBe(initialPop)
    expect(screen.getByTestId('inc-btn').textContent).toBe('Count: 1')
    expect(document.activeElement).toBe(incBtn)
  })

  it('forwards payload callback children cleanly through a wrapper component while preserving DOM identity', () => {
    const handle = Popover.createHandle<string>()

    function WrappedPopover(props: {
      handle: typeof handle
      children: (ctx: { payload: string | undefined }) => any
    }) {
      return <Popover.Root handle={props.handle}>{props.children}</Popover.Root>
    }

    render(() => (
      <div>
        <Popover.Trigger handle={handle} id="w1" payload="Wrapped One">
          W1
        </Popover.Trigger>
        <Popover.Trigger handle={handle} id="w2" payload="Wrapped Two">
          W2
        </Popover.Trigger>
        <WrappedPopover handle={handle}>
          {(ctx) => (
            <Popover.Portal>
              <Popover.Positioner data-testid="wrapped-pos">
                <Popover.Popup data-testid="wrapped-pop">{ctx.payload}</Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          )}
        </WrappedPopover>
      </div>
    ))
    flush()

    handle.open('w1')
    flush()
    const initialPop = screen.getByTestId('wrapped-pop')
    expect(initialPop.textContent).toBe('Wrapped One')

    handle.open('w2')
    flush()
    expect(screen.getByTestId('wrapped-pop')).toBe(initialPop)
    expect(initialPop.textContent).toBe('Wrapped Two')
  })
})
